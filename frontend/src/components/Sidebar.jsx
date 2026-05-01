import React from 'react'
import { useAuth } from '../contexts/AuthContext'

const ROOMS = [
  { id: 'general', label: 'general', desc: 'General discussion' },
  { id: 'tech', label: 'tech', desc: 'Tech & engineering' },
  { id: 'random', label: 'random', desc: 'Random stuff' },
  { id: 'devops', label: 'devops', desc: 'Infrastructure & DevOps' },
  { id: 'distributed', label: 'distributed', desc: 'Distributed systems talk' },
]

const AVATAR_COLORS = ['7c3aed', '3b82f6', '10b981', 'f59e0b', 'ef4444', 'ec4899', 'f97316', '06b6d4']

function getAvatarColor(username) {
  if (!username) return AVATAR_COLORS[0]
  let h = 0
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) & 0xffffffff
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

export default function Sidebar({ currentRoom, onRoomChange, onlineUsers, connectedServer }) {
  const { user, logout } = useAuth()
  const unreadCount = {}

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h2>DistChat</h2>
        <div className="connection-badge">
          <span className="dot" />
          {connectedServer || 'connecting...'}
        </div>
      </div>

      <div style={{ overflowY: 'auto', flex: 1 }}>
        <div className="sidebar-section">
          <div className="sidebar-section-title">Channels</div>
          {ROOMS.map(room => (
            <div
              key={room.id}
              className={`room-item ${currentRoom === room.id ? 'active' : ''}`}
              onClick={() => onRoomChange(room.id)}
            >
              <span className="room-hash">#</span>
              <span>{room.label}</span>
              {unreadCount[room.id] > 0 && (
                <span className="unread-badge">{unreadCount[room.id]}</span>
              )}
            </div>
          ))}
        </div>

        <div className="sidebar-divider" />

        <div className="sidebar-section">
          <div className="sidebar-section-title">Online — {onlineUsers.length}</div>
          {onlineUsers.map(u => (
            <div key={u.id} className="online-user">
              <div
                className="avatar"
                style={{ background: `#${getAvatarColor(u.username)}` }}
              >
                {u.username[0].toUpperCase()}
              </div>
              <span style={{ fontSize: 13, color: u.id === String(user?.id) ? 'var(--text)' : 'var(--text-muted)' }}>
                {u.username}
                {u.id === String(user?.id) && ' (you)'}
              </span>
              <span style={{ marginLeft: 'auto', fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                {u.server?.replace('server-', 's')}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="sidebar-footer">
        <div
          className="avatar-sm"
          style={{ background: `#${getAvatarColor(user?.username)}` }}
        >
          {user?.username?.[0]?.toUpperCase()}
        </div>
        <div className="sidebar-footer-user">
          <div className="sidebar-footer-username">{user?.username}</div>
          <div className="sidebar-footer-status">● Online</div>
        </div>
        <button className="btn-logout" onClick={logout} title="Logout">
          ↩
        </button>
      </div>
    </div>
  )
}
