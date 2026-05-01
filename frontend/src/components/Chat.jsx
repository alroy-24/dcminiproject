import React, { useState, useEffect, useCallback, useRef } from 'react'
import { io } from 'socket.io-client'
import Sidebar from './Sidebar'
import MessageList from './MessageList'
import MessageInput from './MessageInput'
import KafkaDashboard from './KafkaDashboard'
import { useAuth } from '../contexts/AuthContext'

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost'

export default function Chat() {
  const { token, user } = useAuth()
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)
  const [connectedServer, setConnectedServer] = useState('')
  const [currentRoom, setCurrentRoom] = useState('general')
  const [messages, setMessages] = useState([])
  const [onlineUsers, setOnlineUsers] = useState([])
  const [typingUsers, setTypingUsers] = useState({})
  const [showKafka, setShowKafka] = useState(true)
  const socketRef = useRef(null)
  const prevRoomRef = useRef(null)

  useEffect(() => {
    const s = io(WS_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    })

    socketRef.current = s
    setSocket(s)

    s.on('connect', () => {
      setConnected(true)
      s.emit('join-room', currentRoom)
    })

    s.on('disconnect', () => {
      setConnected(false)
      setConnectedServer('')
    })

    s.on('connect_error', (err) => {
      console.error('Socket connection error:', err.message)
    })

    s.on('online-users', (users) => {
      setOnlineUsers(users)
      const me = users.find(u => u.id === String(user?.id))
      if (me?.server) setConnectedServer(me.server)
    })

    s.on('message-history', (msgs) => {
      setMessages(msgs)
    })

    s.on('new-message', (msg) => {
      setMessages(prev => [...prev, msg])
    })

    s.on('typing-indicator', ({ userId, username, isTyping }) => {
      setTypingUsers(prev => {
        if (isTyping) return { ...prev, [userId]: { username } }
        const next = { ...prev }
        delete next[userId]
        return next
      })
    })

    s.on('message-reaction-update', ({ messageId, reactions }) => {
      setMessages(prev => prev.map(m =>
        m._id === messageId ? { ...m, reactions } : m
      ))
    })

    s.on('room-event', ({ type, username, room }) => {
      setMessages(prev => [...prev, {
        _id: `sys-${Date.now()}`,
        type: 'system',
        content: type === 'join' ? `${username} joined the channel` : `${username} left the channel`,
        timestamp: new Date().toISOString(),
      }])
    })

    return () => {
      s.disconnect()
    }
  }, [token])

  useEffect(() => {
    if (!socketRef.current || !connected) return
    if (prevRoomRef.current && prevRoomRef.current !== currentRoom) {
      socketRef.current.emit('leave-room', prevRoomRef.current)
    }
    socketRef.current.emit('join-room', currentRoom)
    prevRoomRef.current = currentRoom
    setMessages([])
    setTypingUsers({})
  }, [currentRoom, connected])

  const handleSend = useCallback((content) => {
    if (!socketRef.current || !connected) return
    socketRef.current.emit('send-message', { room: currentRoom, content })
  }, [currentRoom, connected])

  const handleTyping = useCallback((isTyping) => {
    socketRef.current?.emit('typing', { room: currentRoom, isTyping })
  }, [currentRoom])

  const handleReact = useCallback((messageId, emoji) => {
    socketRef.current?.emit('react-to-message', { messageId, emoji })
  }, [])

  if (!connected && !socketRef.current) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <div className="loading-text">Connecting to distributed cluster...</div>
      </div>
    )
  }

  return (
    <div className="chat-layout">
      <Sidebar
        currentRoom={currentRoom}
        onRoomChange={setCurrentRoom}
        onlineUsers={onlineUsers}
        connectedServer={connectedServer}
      />

      <div className="chat-area">
        <div className="chat-header">
          <span style={{ fontSize: 18 }}>#</span>
          <span className="chat-header-room">{currentRoom}</span>
          <span className="chat-header-desc">
            {onlineUsers.length} online
          </span>

          {!connected && (
            <span style={{
              fontSize: 11,
              background: 'var(--red-light)',
              color: 'var(--red)',
              padding: '2px 8px',
              borderRadius: 4,
              fontFamily: 'var(--font-mono)',
            }}>
              Reconnecting...
            </span>
          )}

          <div className="header-actions">
            <button
              className={`btn-icon ${showKafka ? 'active' : ''}`}
              onClick={() => setShowKafka(v => !v)}
              title="Toggle Kafka Dashboard"
            >
              ⚡
            </button>
          </div>
        </div>

        <MessageList
          messages={messages}
          typingUsers={typingUsers}
          onReact={handleReact}
        />

        <MessageInput
          room={currentRoom}
          onSend={handleSend}
          onTyping={handleTyping}
        />
      </div>

      {showKafka && <KafkaDashboard socket={socket} />}
    </div>
  )
}
