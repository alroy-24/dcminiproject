import React from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Login from './components/Login'
import Chat from './components/Chat'

function AppInner() {
  const { isAuth } = useAuth()
  return isAuth ? <Chat /> : <Login />
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  )
}
