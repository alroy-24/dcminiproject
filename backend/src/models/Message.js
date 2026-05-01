const mongoose = require('mongoose');

const reactionSchema = new mongoose.Schema({
  emoji: { type: String, required: true },
  userId: { type: String, required: true },
  username: { type: String, required: true },
}, { _id: false });

const messageSchema = new mongoose.Schema({
  content: { type: String, required: true, maxlength: 2000 },
  room: { type: String, required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['text', 'system', 'image'], default: 'text' },
  reactions: { type: [reactionSchema], default: [] },
  serverId: { type: String },
  kafkaPartition: { type: Number },
  timestamp: { type: Date, default: Date.now, index: true },
});

messageSchema.index({ room: 1, timestamp: -1 });

module.exports = mongoose.model('Message', messageSchema);
