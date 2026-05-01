import React, { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'

export default function Login() {
  const { login, register } = useAuth()
  const [tab, setTab] = useState('login')
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (tab === 'login') {
        await login(form.username, form.password)
      } else {
        await register(form.username, form.email, form.password)
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Connection failed. Is the server running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-icon">💬</div>
          <h1>DistChat</h1>
        </div>

        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', marginBottom: 24, lineHeight: 1.6 }}>
          Real-time distributed messaging<br />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent)' }}>
            Kafka · ZooKeeper · Redis · MongoDB
          </span>
        </p>

        <div className="login-tabs">
          <button className={`login-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>
            Sign In
          </button>
          <button className={`login-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>
            Register
          </button>
        </div>

        {error && <div className="error-msg">⚠ {error}</div>}

        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              className="form-input"
              type="text"
              name="username"
              value={form.username}
              onChange={handle}
              placeholder="e.g. alice"
              required
              autoFocus
            />
          </div>

          {tab === 'register' && (
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                className="form-input"
                type="email"
                name="email"
                value={form.email}
                onChange={handle}
                placeholder="alice@example.com"
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              name="password"
              value={form.password}
              onChange={handle}
              placeholder="••••••••"
              required
            />
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Connecting...' : tab === 'login' ? 'Sign In →' : 'Create Account →'}
          </button>
        </form>

        <div style={{ marginTop: 20, padding: '12px', background: 'var(--bg-elevated)', borderRadius: 8, fontSize: 12, color: 'var(--text-dim)' }}>
          <div style={{ marginBottom: 6, color: 'var(--text-muted)', fontWeight: 600 }}>Architecture</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {['⚡ Apache Kafka (2 brokers, 3 partitions)', '🐘 ZooKeeper (leader election)', '🔴 Redis (Socket.io adapter)', '🍃 MongoDB (message persistence)', '⚖️ Nginx (load balancer)', '🖥 2× Node.js chat servers'].map(item => (
              <div key={item} style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{item}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
