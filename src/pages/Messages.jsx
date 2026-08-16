import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Send, MessageCircle, Phone, Mail, User, Building2 } from 'lucide-react'
import { messagesApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { relativeTime } from '../lib/format'
import { Avatar } from '../components/ui/Table'

// Compact contact card shown to sellers in thread header when buyer contact has been shared
function BuyerContactBanner({ buyer }) {
  return (
    <div className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/50 rounded-xl p-3 mb-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-blue-300">
        <User className="w-3.5 h-3.5" />
        Buyer contact info shared
      </div>
      <div className="flex flex-wrap gap-3 ml-1">
        <a href={`tel:${buyer.phone}`}
          className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-200 font-medium transition">
          <Phone className="w-3 h-3" />{buyer.phone}
        </a>
        <a href={`mailto:${buyer.email}`}
          className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-200 font-medium transition truncate max-w-[200px]">
          <Mail className="w-3 h-3" />{buyer.email}
        </a>
      </div>
    </div>
  )
}

export default function Messages() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const { error: toastError } = useToast()
  const [threads, setThreads] = useState([])
  const [activeThread, setActiveThread] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const messagesEndRef = useRef(null)
  const pollRef = useRef(null)

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    fetchThreads()
  }, [user])

  useEffect(() => {
    if (activeThread) {
      fetchMessages(activeThread)
      if (pollRef.current) clearInterval(pollRef.current)
      pollRef.current = setInterval(() => fetchMessages(activeThread), 4000)
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [activeThread?.propertyId, activeThread?.otherUserId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchThreads = async () => {
    setLoading(true)
    try {
      const data = await messagesApi.list({ userId: user.id })
      const seen = new Set()
      const built = []
      for (const msg of (data ?? [])) {
        const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id
        const key = `${msg.property_id}-${otherId}`
        if (seen.has(key)) continue
        seen.add(key)
        const otherUser = msg.sender_id === user.id
          ? (msg.receiver || { name: 'User', role: 'buyer', email: '' })
          : (msg.sender || { name: 'Owner', role: 'owner', email: '' })
        built.push({
          propertyId:  msg.property_id || 'general',
          otherUserId: otherId,
          property:    msg.properties || { title: 'Direct Inquiry', city: 'General' },
          otherUser,
          lastMessage: msg,
          unread: !msg.is_read && msg.receiver_id === user.id,
        })
      }
      setThreads(built)
    } catch (err) {
      toastError(err.message)
    }
    setLoading(false)
  }

  const fetchMessages = useCallback(async (thread) => {
    try {
      const data = await messagesApi.list({
        userId: user.id,
        otherUserId: thread.otherUserId,
        propertyId: thread.propertyId !== 'general' ? thread.propertyId : undefined,
      })
      setMessages(data ?? [])
    } catch (_) {}
  }, [user])

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!user || !activeThread || !newMessage.trim()) return
    setSending(true)

    try {
      await messagesApi.send({
        property_id:  activeThread.propertyId !== 'general' ? activeThread.propertyId : undefined,
        sender_id:    user.id,
        sender_name:  profile?.name || 'User',
        receiver_id:  activeThread.otherUserId,
        content:      newMessage.trim(),
      })
      setSending(false)
      setNewMessage('')
      await fetchMessages(activeThread)
      await fetchThreads()
    } catch (err) {
      setSending(false)
      toastError(err.message)
    }
  }

  // Determine if the other user in the active thread is a buyer (for seller's contact banner)
  const isSellerViewing = profile?.role === 'owner' && activeThread?.otherUser.role === 'buyer'

  if (!user) return null

  return (
    <div className="h-[calc(100vh-64px)] min-h-[calc(100dvh-64px)] flex bg-neutral-50 dark:bg-neutral-950 transition-colors overflow-hidden">
      {/* Thread list */}
      <aside className={`w-full sm:w-80 lg:w-96 bg-white dark:bg-neutral-900 border-r border-neutral-100 dark:border-neutral-800 flex flex-col shrink-0 transition-colors ${activeThread ? 'hidden sm:flex' : 'flex'}`}>
        <div className="px-4 py-4 border-b border-neutral-100 dark:border-neutral-800">
          <h1 className="text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Messages
          </h1>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : threads.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <MessageCircle className="w-10 h-10 text-neutral-300 dark:text-neutral-700 mb-3" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">No conversations yet</p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Browse listings and message sellers to get started</p>
            <Link to="/explore" className="mt-4 text-sm text-blue-600 dark:text-blue-400 hover:underline">Browse listings</Link>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-neutral-50 dark:divide-neutral-800/60">
            {threads.map(t => (
              <button
                key={`${t.propertyId}-${t.otherUserId}`}
                onClick={() => setActiveThread(t)}
                className={`w-full px-4 py-3.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition flex items-center gap-3 ${
                  activeThread?.propertyId === t.propertyId && activeThread?.otherUserId === t.otherUserId
                    ? 'bg-blue-50/70 dark:bg-blue-950/40'
                    : ''
                }`}
              >
                <Avatar name={t.otherUser.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-white truncate">{t.otherUser.name}</span>
                    <span className="text-xs text-neutral-400 dark:text-neutral-500 shrink-0">{relativeTime(t.lastMessage.created_at)}</span>
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">{t.property.title}</div>
                  <div className="text-xs text-neutral-400 dark:text-neutral-500 truncate">{t.lastMessage.text}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>

      {/* Chat area */}
      {activeThread ? (
        <div className={`flex-1 flex flex-col min-w-0 ${!activeThread ? 'hidden sm:flex' : 'flex'}`}>
          {/* Chat header */}
          <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 px-4 py-3 flex items-center gap-3 shrink-0 transition-colors">
            <button
              onClick={() => setActiveThread(null)}
              className="sm:hidden p-2 -ml-1 text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label="Back to conversations"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <Avatar name={activeThread.otherUser.name} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-neutral-900 dark:text-white text-sm truncate">{activeThread.otherUser.name}</div>
              <Link
                to={`/property/${activeThread.propertyId}`}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 mt-0.5 truncate"
              >
                <Building2 className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeThread.property.title}</span>
              </Link>
            </div>
            {/* Show seller contact buttons if user is a buyer */}
            {(profile?.role === 'buyer' || !profile?.role) && (
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={`tel:${activeThread.otherUser.phone}`}
                  title={`Call ${activeThread.otherUser.name}`}
                  className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-900/40 rounded-xl transition min-w-[38px] min-h-[38px] flex items-center justify-center"
                >
                  <Phone className="w-4 h-4" />
                </a>
                <a
                  href={`mailto:${activeThread.otherUser.email}`}
                  title={`Email ${activeThread.otherUser.name}`}
                  className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-900/40 rounded-xl transition min-w-[38px] min-h-[38px] flex items-center justify-center"
                >
                  <Mail className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3">
            {/* Buyer contact banner for sellers */}
            {isSellerViewing && (
              <BuyerContactBanner buyer={activeThread.otherUser} />
            )}

            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <MessageCircle className="w-10 h-10 text-neutral-300 dark:text-neutral-700 mb-3" />
                <p className="text-sm text-neutral-500 dark:text-neutral-400">Start the conversation</p>
              </div>
            ) : messages.map(msg => {
              const isMine = msg.sender_id === user.id
              return (
                <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  {!isMine && (
                    <Avatar name={activeThread.otherUser.name} size="sm" />
                  )}
                  <div className={`max-w-[85%] sm:max-w-[70%] ml-2 ${isMine ? 'ml-0 mr-0' : ''}`}>
                    <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                      isMine
                        ? 'bg-blue-600 text-white rounded-br-sm shadow-sm'
                        : 'bg-white dark:bg-neutral-850 border border-neutral-100 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-bl-sm shadow-xs'
                    }`}>
                      {msg.text}
                    </div>
                    <div className={`text-xs text-neutral-400 dark:text-neutral-500 mt-0.5 ${isMine ? 'text-right' : 'text-left ml-1'}`}>
                      {relativeTime(msg.created_at)}
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Message input */}
          <form
            onSubmit={sendMessage}
            className="bg-white dark:bg-neutral-900 border-t border-neutral-100 dark:border-neutral-800 px-3 sm:px-4 py-3 flex items-end gap-2 sm:gap-3 shrink-0 transition-colors"
          >
            <textarea
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e) }
              }}
              rows={1}
              placeholder="Type a message…"
              className="flex-1 px-3.5 sm:px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              style={{ minHeight: '42px', maxHeight: '120px' }}
            />
            <button
              type="submit"
              disabled={sending || !newMessage.trim()}
              className="w-11 h-11 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition shrink-0 shadow-sm touch-manipulation"
              aria-label="Send message"
            >
              {sending
                ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <Send className="w-4 h-4" />
              }
            </button>
          </form>
        </div>
      ) : (
        <div className="hidden sm:flex flex-1 flex-col items-center justify-center text-center p-8">
          <MessageCircle className="w-12 h-12 text-neutral-300 dark:text-neutral-700 mb-3" />
          <p className="font-medium text-neutral-600 dark:text-neutral-300">Select a conversation</p>
          <p className="text-sm text-neutral-400 dark:text-neutral-500 mt-1">Choose a thread from the left to start chatting</p>
        </div>
      )}
    </div>
  )
}
