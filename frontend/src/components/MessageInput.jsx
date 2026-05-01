import React, { useState, useRef, useCallback } from 'react'

export default function MessageInput({ room, onSend, onTyping }) {
  const [value, setValue] = useState('')
  const typingTimer = useRef(null)
  const isTypingRef = useRef(false)

  const handleChange = useCallback((e) => {
    setValue(e.target.value)

    if (!isTypingRef.current) {
      isTypingRef.current = true
      onTyping(true)
    }

    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(() => {
      isTypingRef.current = false
      onTyping(false)
    }, 1500)
  }, [onTyping])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }, [value, room])

  const submit = useCallback(() => {
    const trimmed = value.trim()
    if (!trimmed || !room) return
    onSend(trimmed)
    setValue('')
    clearTimeout(typingTimer.current)
    isTypingRef.current = false
    onTyping(false)
  }, [value, room, onSend, onTyping])

  return (
    <div className="message-input-container">
      <div className="message-input-wrapper">
        <textarea
          className="message-input"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={room ? `Message #${room}` : 'Select a channel first'}
          disabled={!room}
          rows={1}
          style={{ height: 'auto' }}
          onInput={e => {
            e.target.style.height = 'auto'
            e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
          }}
        />
        <button
          className="btn-send"
          onClick={submit}
          disabled={!value.trim() || !room}
          title="Send (Enter)"
        >
          ↑
        </button>
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4, marginLeft: 2 }}>
        Enter to send · Shift+Enter for new line
      </div>
    </div>
  )
}
