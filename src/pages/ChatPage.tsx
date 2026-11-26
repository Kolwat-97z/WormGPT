import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, streamChat, type ChatMessage, type ProviderStatus } from '../api'
import Composer from '../components/Composer'
import MessageContent from '../components/MessageContent'

const SUGGESTIONS = [
  'Explain this stack trace and suggest a fix',
  'Write unit tests for a function I paste',
  'Review a diff for edge cases',
]

export default function ChatPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [title, setTitle] = useState('New conversation')
  const [loading, setLoading] = useState(Boolean(id))
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState('')
  const [streamText, setStreamText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<ProviderStatus | null>(null)

  const skipLoadRef = useRef<string | null>(null)
  const streamRef = useRef('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api
      .status()
      .then(setStatus)
      .catch(() => setStatus(null))
  }, [])

  useEffect(() => {
    setError(null)
    if (!id) {
      setMessages([])
      setTitle('New conversation')
      setLoading(false)
      return
    }
    if (skipLoadRef.current === id) {
      skipLoadRef.current = null
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    api
      .conversation(id)
      .then(({ conversation, messages: loaded }) => {
        if (cancelled) return
        setMessages(loaded)
        setTitle(conversation.title)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load this conversation.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [messages, streamText, loading])

  async function send() {
    const content = draft.trim()
    if (!content || sending) return

    setDraft('')
    setError(null)
    setSending(true)
    setStreamText('')
    streamRef.current = ''

    const optimistic: ChatMessage = {
      id: `pending-${Date.now()}`,
      conversationId: id ?? '',
      role: 'user',
      content,
      createdAt: Date.now(),
    }
    setMessages((previous) => [...previous, optimistic])

    let conversationId = id

    await streamChat(
      { conversationId: id, content },
      {
        onMeta: (meta) => {
          conversationId = meta.conversationId
          setTitle(meta.title)
          if (!id) skipLoadRef.current = meta.conversationId
        },
        onDelta: (text) => {
          streamRef.current += text
          setStreamText(streamRef.current)
        },
        onDone: ({ messageId }) => {
          const reply = streamRef.current
          setMessages((previous) => [
            ...previous,
            {
              id: messageId,
              conversationId: conversationId ?? '',
              role: 'assistant',
              content: reply,
              createdAt: Date.now(),
            },
          ])
          setStreamText('')
        },
        onError: (message) => {
          setError(message)
          setStreamText('')
        },
      },
    )

    setSending(false)
    if (!id && conversationId) navigate(`/chat/${conversationId}`, { replace: true })
  }

  const subtitle = !status
    ? 'Coding & QA assistant'
    : status.mode === 'demo'
      ? 'Demo mode — no model connected'
      : `Connected · ${status.model}`

  return (
    <section className="chat-page">
      <header className="page-header">
        <div className="page-heading">
          <h1 className="page-title">{title}</h1>
          <p className="page-sub">{subtitle}</p>
        </div>
        {status?.mode === 'demo' && <span className="badge">Demo</span>}
      </header>

      <div className="messages" ref={scrollRef}>
        {loading && <p className="muted">Loading conversation…</p>}

        {!loading && messages.length === 0 && !streamText && (
          <div className="empty-state">
            <h2>How can I help with your code?</h2>
            <p className="muted">Ask a question, paste an error, or hand me a diff to review.</p>
            <div className="suggestions">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="chip"
                  onClick={() => setDraft(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <article key={message.id} className={`message ${message.role}`}>
            {message.role === 'assistant' && (
              <span className="avatar" aria-hidden="true">
                D
              </span>
            )}
            <div className="bubble">
              <MessageContent content={message.content} />
            </div>
          </article>
        ))}

        {streamText && (
          <article className="message assistant">
            <span className="avatar" aria-hidden="true">
              D
            </span>
            <div className="bubble">
              <MessageContent content={streamText} />
              <span className="caret" aria-hidden="true" />
            </div>
          </article>
        )}

        {sending && !streamText && (
          <article className="message assistant">
            <span className="avatar" aria-hidden="true">
              D
            </span>
            <div className="bubble">
              <span className="typing">Thinking…</span>
            </div>
          </article>
        )}
      </div>

      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}

      <Composer value={draft} onChange={setDraft} onSend={send} disabled={sending} />
    </section>
  )
}
