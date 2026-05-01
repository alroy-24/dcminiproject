import React, { useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'

const EMOJIS = ['👍', '❤️', '😂', '😮', '🔥', '🚀']

const AVATAR_COLORS = ['7c3aed', '3b82f6', '10b981', 'f59e0b', 'ef4444', 'ec4899', 'f97316', '06b6d4']

function getAvatarColor(username) {
  if (!username) return AVATAR_COLORS[0]
  let h = 0
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) & 0xffffffff
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

function formatTime(ts) {
  const d = new Date(ts)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function Message({ msg, isOwn, onReact }) {
  const reactionMap = {}
  msg.reactions?.forEach(r => {
    if (!reactionMap[r.emoji]) reactionMap[r.emoji] = { count: 0, users: [] }
    reactionMap[r.emoji].count++
    reactionMap[r.emoji].users.push(r.userId)
  })

  return (
    <div className={`message-group ${isOwn ? 'own' : ''}`} style={{ position: 'relative' }}>
      <div
        className="avatar-lg"
        style={{ background: `#${getAvatarColor(msg.sender?.username)}` }}
      >
        {msg.sender?.username?.[0]?.toUpperCase() || '?'}
      </div>
      <div className="message-body">
        <div className="message-meta">
          <span className="message-username" style={{ color: `#${getAvatarColor(msg.sender?.username)}` }}>
            {msg.sender?.username || 'Unknown'}
          </span>
          <span className="message-time">{formatTime(msg.timestamp)}</span>
          {msg.serverId && (
            <span style={{
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-dim)',
              background: 'var(--bg-elevated)',
              padding: '1px 5px',
              borderRadius: 4,
            }}>
              via {msg.serverId}
            </span>
          )}
          {msg.kafkaPartition !== undefined && (
            <span style={{
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              color: 'var(--accent)',
              background: 'var(--accent-light)',
              padding: '1px 5px',
              borderRadius: 4,
            }}>
              p{msg.kafkaPartition}
            </span>
          )}
        </div>

        <div className="reaction-picker">
          {EMOJIS.map(e => (
            <button key={e} className="emoji-btn" onClick={() => onReact(msg._id, e)}>{e}</button>
          ))}
        </div>

        <div className={`message-bubble ${isOwn ? 'own' : 'other'}`}>
          {msg.content}
        </div>

        {Object.keys(reactionMap).length > 0 && (
          <div className="message-reactions">
            {Object.entries(reactionMap).map(([emoji, data]) => (
              <div
                key={emoji}
                className="reaction-chip"
                onClick={() => onReact(msg._id, emoji)}
                title={`${data.count} reaction${data.count > 1 ? 's' : ''}`}
              >
                {emoji}
                <span className="reaction-count">{data.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function MessageList({ messages, typingUsers, onReact }) {
  const { user } = useAuth()
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const typingList = Object.values(typingUsers).filter(u => u.username !== user?.username)

  return (
    <div className="messages-container">
      {messages.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">💬</div>
          <h3>No messages yet</h3>
          <p>Be the first to send a message in this channel</p>
        </div>
      ) : (
        messages.map((msg, i) => {
          if (msg.type === 'system') {
            return <div key={msg._id || i} className="system-message">{msg.content}</div>
          }
          const isOwn = String(msg.sender?._id || msg.sender?.id || msg.sender) === String(user?.id)
          return (
            <Message
              key={msg._id || i}
              msg={msg}
              isOwn={isOwn}
              onReact={onReact}
            />
          )
        })
      )}

      {typingList.length > 0 && (
        <div className="typing-indicator">
          <span className="typing-dots">
            <span /><span /><span />
          </span>
          {' '}
          {typingList.map(u => u.username).join(', ')}
          {' '}{typingList.length === 1 ? 'is' : 'are'} typing...
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  )
}
