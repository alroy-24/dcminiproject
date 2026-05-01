import React, { createContext, useContext, useState, useCallback } from 'react'
import axios from 'axios'

const AuthContext = createContext(null)

const API = import.meta.env.VITE_API_URL || 'http://localhost'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('chat_user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const [token, setToken] = useState(() => localStorage.getItem('chat_token') || null)

  const login = useCallback(async (username, password) => {
    const res = await axios.post(`${API}/api/auth/login`, { username, password })
    localStorage.setItem('chat_token', res.data.token)
    localStorage.setItem('chat_user', JSON.stringify(res.data.user))
    setToken(res.data.token)
    setUser(res.data.user)
    return res.data
  }, [])

  const register = useCallback(async (username, email, password) => {
    const res = await axios.post(`${API}/api/auth/register`, { username, email, password })
    localStorage.setItem('chat_token', res.data.token)
    localStorage.setItem('chat_user', JSON.stringify(res.data.user))
    setToken(res.data.token)
    setUser(res.data.user)
    return res.data
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('chat_token')
    localStorage.removeItem('chat_user')
    setToken(null)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isAuth: !!token }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
