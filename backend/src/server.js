require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const { createClient } = require('redis');
const { createAdapter } = require('@socket.io/redis-adapter');
const jwt = require('jsonwebtoken');

const { initProducer, sendMessage, getTopicMetadata } = require('./kafka/producer');
const { initConsumer } = require('./kafka/consumer');
const authRoutes = require('./routes/auth');
const messageRoutes = require('./routes/messages');
const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000,
  transports: ['websocket', 'polling'],
});

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);

const metrics = {
  messagesProduced: 0,
  messagesConsumed: 0,
  activeConsumerGroups: [],
  startTime: Date.now(),
};

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    serverId: process.env.SERVER_ID,
    uptime: Math.floor((Date.now() - metrics.startTime) / 1000),
    connectedClients: io.sockets.sockets.size,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/metrics', async (req, res) => {
  const topicData = await getTopicMetadata();
  res.json({
    ...metrics,
    serverId: process.env.SERVER_ID,
    uptime: Math.floor((Date.now() - metrics.startTime) / 1000),
    connectedClients: io.sockets.sockets.size,
    brokers: ['kafka1:29092', 'kafka2:29093'],
    topics: topicData?.metadata?.topics || [],
    consumerGroups: topicData?.groups?.groups || [],
  });
});

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication required'));
  try {
    socket.user = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

const connectedUsers = new Map();

function hashRoom(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  }
  return Math.abs(h);
}

io.on('connection', (socket) => {
  const { id, username, avatar } = socket.user;
  console.log(`[Socket] ${username} connected (${process.env.SERVER_ID})`);

  connectedUsers.set(id, { id, username, avatar, socketId: socket.id, server: process.env.SERVER_ID });
  io.emit('online-users', Array.from(connectedUsers.values()));

  socket.on('join-room', async (roomId) => {
    socket.join(roomId);

    try {
      const messages = await Message.find({ room: roomId })
        .sort({ timestamp: -1 })
        .limit(60)
        .populate('sender', 'username avatar')
        .lean();
      socket.emit('message-history', messages.reverse());
    } catch (err) {
      console.error('[DB] message history error:', err.message);
    }

    socket.to(roomId).emit('room-event', {
      type: 'join',
      username,
      room: roomId,
      timestamp: new Date().toISOString(),
    });

    const partition = hashRoom(roomId) % 2;
    await sendMessage('user-events', {
      type: 'USER_JOINED',
      userId: id,
      username,
      room: roomId,
      serverId: process.env.SERVER_ID,
      timestamp: new Date().toISOString(),
    }, roomId).catch(console.error);

    metrics.messagesProduced++;
  });

  socket.on('leave-room', (roomId) => {
    socket.leave(roomId);
    socket.to(roomId).emit('room-event', { type: 'leave', username, room: roomId });
  });

  socket.on('send-message', async ({ room, content, type = 'text' }) => {
    if (!content?.trim() || !room) return;

    let message;
    try {
      const partition = hashRoom(room) % 3;

      message = await Message.create({
        content: content.trim(),
        room,
        sender: id,
        type,
        serverId: process.env.SERVER_ID,
        kafkaPartition: partition,
      });

      const populated = await Message.findById(message._id)
        .populate('sender', 'username avatar')
        .lean();

      io.to(room).emit('new-message', populated);

      await sendMessage('chat-messages', {
        messageId: message._id.toString(),
        content: content.trim(),
        room,
        sender: { id, username },
        serverId: process.env.SERVER_ID,
        partition,
        timestamp: new Date().toISOString(),
      }, room);

      metrics.messagesProduced++;
      io.emit('kafka-metrics-update', { messagesProduced: metrics.messagesProduced, messagesConsumed: metrics.messagesConsumed });
    } catch (err) {
      console.error('[Socket] send-message error:', err.message);
      socket.emit('error-event', { message: 'Failed to send message' });
    }
  });

  socket.on('typing', ({ room, isTyping }) => {
    socket.to(room).emit('typing-indicator', { userId: id, username, room, isTyping });
  });

  socket.on('react-to-message', async ({ messageId, emoji }) => {
    try {
      const msg = await Message.findById(messageId);
      if (!msg) return;

      const existingIdx = msg.reactions.findIndex(r => r.userId === String(id) && r.emoji === emoji);
      if (existingIdx > -1) {
        msg.reactions.splice(existingIdx, 1);
      } else {
        msg.reactions.push({ emoji, userId: String(id), username });
      }
      await msg.save();

      io.emit('message-reaction-update', {
        messageId,
        reactions: msg.reactions,
      });
    } catch (err) {
      console.error('[Socket] reaction error:', err.message);
    }
  });

  socket.on('disconnect', async () => {
    connectedUsers.delete(id);
    io.emit('online-users', Array.from(connectedUsers.values()));

    await sendMessage('user-events', {
      type: 'USER_DISCONNECTED',
      userId: id,
      username,
      serverId: process.env.SERVER_ID,
      timestamp: new Date().toISOString(),
    }).catch(() => {});

    console.log(`[Socket] ${username} disconnected`);
  });
});

async function connectWithRetry(fn, name, maxRetries = 10, delay = 3000) {
  for (let i = 1; i <= maxRetries; i++) {
    try {
      await fn();
      return;
    } catch (err) {
      console.log(`[Startup] ${name} attempt ${i}/${maxRetries} failed: ${err.message}`);
      if (i === maxRetries) throw err;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

async function start() {
  await connectWithRetry(
    () => mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/chatapp'),
    'MongoDB'
  );
  console.log('[DB] MongoDB connected');

  const pubClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
  const subClient = pubClient.duplicate();

  await connectWithRetry(async () => {
    await Promise.all([pubClient.connect(), subClient.connect()]);
  }, 'Redis');

  io.adapter(createAdapter(pubClient, subClient));
  console.log('[Redis] Socket.io adapter ready');

  await connectWithRetry(() => initProducer(), 'Kafka Producer', 15, 5000);
  await connectWithRetry(() => initConsumer(io, metrics), 'Kafka Consumer', 15, 5000);

  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`[Server] ${process.env.SERVER_ID || 'chat-server'} listening on :${PORT}`);
  });
}

start().catch(err => {
  console.error('[Fatal]', err);
  process.exit(1);
});
