import { useEffect, useMemo, useRef, useState } from "react"
import { io, Socket } from "socket.io-client"

type Message = {
  role: "user" | "assistant"
  content: string
  timestamp?: string
}

type Conversation = {
  id: string
  createdAt: string
  title?: string
  preview?: string
}

type AgentReply = {
  agent: string
  reply: string
}

type AgentCapabilities = {
  type: string
  capabilities: string[]
  description?: string
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  
  if (days === 0) return "Today"
  if (days === 1) return "Yesterday"
  if (days < 7) return `${days} days ago`
  
  return date.toLocaleDateString()
}

function formatTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string>("")
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [agentLabel, setAgentLabel] = useState("")
  const [typing, setTyping] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null)
  const [capabilities, setCapabilities] = useState<AgentCapabilities | null>(null)
  const [capabilitiesOpen, setCapabilitiesOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [darkMode, setDarkMode] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const socketRef = useRef<Socket | null>(null)
  const activeIdRef = useRef<string>("")
  const streamingRef = useRef(false)
  const lastReplyRef = useRef<string>("")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const canSend = useMemo(() => input.trim().length > 0, [input])

  const filteredConversations = useMemo(() => {
    if (!searchQuery) return conversations
    return conversations.filter(conv => 
      conv.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.preview?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [conversations, searchQuery])

  useEffect(() => {
    void loadConversations()
    
    const savedDarkMode = localStorage.getItem('darkMode')
    if (savedDarkMode === 'true') {
      setDarkMode(true)
      document.body.classList.add('dark-mode')
    }
  }, [])

  useEffect(() => {
    if (!activeId) return
    activeIdRef.current = activeId
    void loadConversation(activeId)
    socketRef.current?.emit("join", activeId)
  }, [activeId])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    const socket = io("http://localhost:3000")
    socketRef.current = socket

    socket.on("typing", (payload: { conversationId: string; status: boolean }) => {
      if (payload.conversationId === activeIdRef.current) {
        setTyping(payload.status)
      }
    })

    socket.on("message", (payload: { conversationId: string; agent: string; reply: string }) => {
      if (payload.conversationId !== activeIdRef.current) return
      if (streamingRef.current) return
      if (payload.reply === lastReplyRef.current) return

      setMessages((prev) => {
        const last = prev[prev.length - 1]
        if (last?.role === "assistant" && last.content === payload.reply) {
          return prev
        }
        return [...prev, { role: "assistant", content: payload.reply, timestamp: new Date().toISOString() }]
      })
      setAgentLabel(payload.agent)
      lastReplyRef.current = payload.reply
    })

    return () => {
      socket.disconnect()
    }
  }, [])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [input])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (capabilitiesOpen) setCapabilitiesOpen(false)
        else if (showSettings) setShowSettings(false)
        else if (sidebarOpen) setSidebarOpen(false)
      }
    }
    window.addEventListener("keydown", handleEscape)
    return () => window.removeEventListener("keydown", handleEscape)
  }, [sidebarOpen, capabilitiesOpen, showSettings])

  async function loadConversations() {
    const res = await fetch("/api/conversations")
    const data = (await res.json()) as Conversation[]
    setConversations(data)
    if (!activeId && data.length > 0) {
      setActiveId(data[0].id)
    }
  }

  async function loadConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`)
    const data = (await res.json()) as Message[]
    setMessages(data)
  }

  async function deleteConversation(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    if (!confirm("Delete this conversation?")) return
    
    await fetch(`/api/conversations/${id}`, { method: "DELETE" })
    setConversations((prev) => prev.filter((c) => c.id !== id))
    if (activeId === id) {
      setActiveId("")
      setMessages([])
    }
  }

  async function startNewConversation() {
    const id = `conv_${Date.now()}`
    setActiveId(id)
    setMessages([])
    setSidebarOpen(false)
  }

  async function sendMessage() {
    if (!canSend) return
    const message = input.trim()
    const conversationId = activeId || `conv_${Date.now()}`
    if (!activeId) setActiveId(conversationId)

    setInput("")
    setMessages((prev) => [...prev, { 
      role: "user", 
      content: message,
      timestamp: new Date().toISOString()
    }])
    setLoading(true)
    setAgentLabel("")
    setTyping(true)

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          conversationId,
          agent: selectedAgent ?? undefined,
        }),
      })
      const data = (await res.json()) as AgentReply
      const socketConnected = socketRef.current?.connected ?? false
      if (!socketConnected) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: data.reply,
            timestamp: new Date().toISOString(),
          },
        ])
      }
      setAgentLabel(data.agent)
      lastReplyRef.current = data.reply
      setTimeout(() => {
        if (lastReplyRef.current === data.reply) {
          lastReplyRef.current = ""
        }
      }, 2000)
      await loadConversations()
    } finally {
      setLoading(false)
      setTyping(false)
    }
  }

  async function sendStreamingMessage() {
    if (!canSend) return
    const message = input.trim()
    const conversationId = activeId || `conv_${Date.now()}`
    if (!activeId) setActiveId(conversationId)

    setInput("")
    setMessages((prev) => [...prev, { 
      role: "user", 
      content: message,
      timestamp: new Date().toISOString()
    }])
    setStreaming(true)
    streamingRef.current = true
    setAgentLabel("")
    setTyping(true)

    const res = await fetch("/api/chat/messages/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        conversationId,
        agent: selectedAgent ?? undefined,
      }),
    })

    if (!res.body) {
      setStreaming(false)
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let assistantText = ""
    setMessages((prev) => [...prev, { 
      role: "assistant", 
      content: "",
      timestamp: new Date().toISOString()
    }])

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      assistantText += decoder.decode(value, { stream: true })
      setMessages((prev) => {
        const updated = [...prev]
        const last = updated[updated.length - 1]
        if (last && last.role === "assistant") {
          updated[updated.length - 1] = {
            ...last,
            content: assistantText,
          }
        }
        return updated
      })
    }

    setStreaming(false)
    streamingRef.current = false
    setTyping(false)
    await loadConversations()
  }

  async function openCapabilities(agent: string) {
    const res = await fetch(`/api/agents/${agent}/capabilities`)
    if (!res.ok) return
    const data = (await res.json()) as AgentCapabilities
    setCapabilities(data)
    setCapabilitiesOpen(true)
  }

  function toggleDarkMode() {
    const newDarkMode = !darkMode
    setDarkMode(newDarkMode)
    localStorage.setItem('darkMode', String(newDarkMode))
    document.body.classList.toggle('dark-mode', newDarkMode)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      if (canSend && !loading && !streaming) {
        sendMessage()
      }
    }
  }

  const copyMessage = (content: string, index: number) => {
    navigator.clipboard.writeText(content)
    setCopiedIndex(index)
    setTimeout(() => setCopiedIndex(null), 2000)
  }

  return (
    <div className={`app ${darkMode ? 'dark-mode' : ''}`}>
      {sidebarOpen && (
        <div 
          className="overlay" 
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-content">
          <div className="brand">
            <div className="logo">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="currentColor" opacity="0.9"/>
                <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <h1>Support Desk</h1>
              <p>AI customer care</p>
            </div>
          </div>

          <button className="primary" onClick={startNewConversation}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            New conversation
          </button>

          <div className="search-box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.35-4.35"></path>
            </svg>
            <input 
              type="text" 
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="clear-search">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            )}
          </div>

          <div className="section">
            <div className="section-header">
              <div className="section-title">Conversations</div>
              <span className="conversation-count">{filteredConversations.length}</span>
            </div>
            <div className="conversation-list">
              {filteredConversations.length === 0 ? (
                <div className="empty-state">
                  {searchQuery ? "No matches found" : "No conversations yet"}
                </div>
              ) : (
                filteredConversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`conversation-item ${conv.id === activeId ? "active" : ""}`}
                  >
                    <button
                      className="conversation-main"
                      onClick={() => {
                        setActiveId(conv.id)
                        setSidebarOpen(false)
                      }}
                    >
                      <div className="conversation-header">
                        <div className="conversation-title">{conv.title || conv.id}</div>
                        <small className="conversation-date">{formatDate(conv.createdAt)}</small>
                      </div>
                      {conv.preview && (
                        <p className="conversation-preview">{conv.preview}</p>
                      )}
                    </button>
                    <button
                      className="conversation-delete"
                      onClick={(e) => deleteConversation(conv.id, e)}
                      aria-label="Delete conversation"
                      title="Delete conversation"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="section">
            <div className="section-title">Available Agents</div>
            <div className="agent-list">
              {["support", "order", "billing"].map((agent) => (
                <div className="agent-row" key={agent}>
                  <button
                    className={`agent-pill ${selectedAgent === agent ? "active" : ""}`}
                    onClick={() => setSelectedAgent((prev) => (prev === agent ? null : agent))}
                  >
                    <span className="agent-icon">
                      {agent === "support" && "💬"}
                      {agent === "order" && "📦"}
                      {agent === "billing" && "💳"}
                    </span>
                    <span className="agent-name">{agent}</span>
                    {selectedAgent === agent && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    )}
                  </button>
                  <button
                    className="agent-link"
                    onClick={() => openCapabilities(agent)}
                    title="View capabilities"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="12" y1="16" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="sidebar-footer">
            <button className="settings-btn" onClick={() => setShowSettings(!showSettings)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"></path>
              </svg>
              Settings
            </button>
          </div>
        </div>
      </aside>

      <main className="panel">
        <header className="panel-header">
          <div className="panel-title">
            <button
              className="hamburger"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle menu"
            >
              <span />
              <span />
              <span />
            </button>
            <div>
              <h2>Conversation</h2>
              <p className="subtitle">
                Ask about orders, billing, or general support
              </p>
            </div>
          </div>
          <div className="status">
            {agentLabel && (
              <span className="agent-badge active">
                <span className="pulse" />
                {agentLabel}
              </span>
            )}
            {selectedAgent && (
              <span className="agent-badge routing">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 11 12 14 22 4"></polyline>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                </svg>
                {selectedAgent}
              </span>
            )}
            {(loading || streaming || typing) && (
              <span className="indicator">
                <span className="dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
                {loading && "Processing"}
                {streaming && "Streaming"}
                {typing && !loading && !streaming && "Typing"}
              </span>
            )}
          </div>
        </header>

        <div className="message-list" ref={listRef}>
          {messages.length === 0 && (
            <div className="empty">
              <div className="empty-icon">💬</div>
              <h3>Start a conversation</h3>
              <p>Get help with orders, billing, or general support questions</p>
              <div className="suggestions">
                <button onClick={() => setInput("Where is my order ORD123?")}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="9" cy="21" r="1"></circle>
                    <circle cx="20" cy="21" r="1"></circle>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                  </svg>
                  Track my order
                </button>
                <button onClick={() => setInput("I need a refund")}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="16 12 12 8 8 12"></polyline>
                    <line x1="12" y1="16" x2="12" y2="8"></line>
                  </svg>
                  Request refund
                </button>
                <button onClick={() => setInput("How do I update my billing info?")}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                    <line x1="1" y1="10" x2="23" y2="10"></line>
                  </svg>
                  Update billing
                </button>
              </div>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div key={idx} className={`bubble ${msg.role}`}>
              <div className="bubble-header">
                <span className="bubble-avatar">
                  {msg.role === "user" ? "👤" : "🤖"}
                </span>
                <span className="bubble-label">
                  {msg.role === "user" ? "You" : "Assistant"}
                </span>
                {msg.timestamp && (
                  <span className="bubble-time">{formatTime(msg.timestamp)}</span>
                )}
              </div>
              <p>{msg.content}</p>
              <div className="bubble-actions">
                <button 
                  className={`bubble-action ${copiedIndex === idx ? 'copied' : ''}`}
                  onClick={() => copyMessage(msg.content, idx)}
                  title={copiedIndex === idx ? "Copied!" : "Copy message"}
                >
                  {copiedIndex === idx ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                  )}
                </button>
              </div>
            </div>
          ))}
          {typing && messages[messages.length - 1]?.role === "user" && (
            <div className="bubble assistant typing-indicator">
              <div className="bubble-header">
                <span className="bubble-avatar">🤖</span>
                <span className="bubble-label">Assistant</span>
              </div>
              <div className="typing-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
        </div>

        <footer className="composer">
          {selectedAgent && (
            <div className="routing-banner">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
              <span>Routing to <strong>{selectedAgent}</strong> agent</span>
              <button onClick={() => setSelectedAgent(null)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          )}
          <div className="composer-wrapper">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message... (Enter to send, Shift+Enter for new line)"
              rows={1}
              disabled={loading || streaming}
            />
            <div className="actions">
              <button 
                onClick={sendMessage} 
                disabled={!canSend || loading || streaming}
                className="send-btn"
                title="Send message (Enter)"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
                Send
              </button>
              <button 
                onClick={sendStreamingMessage} 
                disabled={!canSend || streaming || loading}
                className="stream-btn"
                title="Stream response"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                </svg>
                Stream
              </button>
            </div>
          </div>
        </footer>
      </main>

      {capabilitiesOpen && capabilities && (
        <div className="modal-overlay" onClick={() => setCapabilitiesOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{capabilities.type} Agent</h3>
                {capabilities.description && (
                  <p className="modal-description">{capabilities.description}</p>
                )}
              </div>
              <button onClick={() => setCapabilitiesOpen(false)} className="modal-close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="modal-body">
              <h4>Capabilities</h4>
              <ul>
                {capabilities.capabilities.map((cap, idx) => (
                  <li key={idx}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    {cap}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Settings</h3>
              <button onClick={() => setShowSettings(false)} className="modal-close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="modal-body">
              <div className="setting-item">
                <div className="setting-info">
                  <h4>Dark Mode</h4>
                  <p>Toggle dark theme for the interface</p>
                </div>
                <label className="toggle-switch">
                  <input 
                    type="checkbox" 
                    checked={darkMode}
                    onChange={toggleDarkMode}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
              <div className="setting-item">
                <div className="setting-info">
                  <h4>Auto-scroll</h4>
                  <p>Automatically scroll to new messages</p>
                </div>
                <label className="toggle-switch">
                  <input type="checkbox" defaultChecked />
                  <span className="toggle-slider"></span>
                </label>
              </div>
              <div className="setting-item">
                <div className="setting-info">
                  <h4>Sound notifications</h4>
                  <p>Play sound when receiving messages</p>
                </div>
                <label className="toggle-switch">
                  <input type="checkbox" />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
