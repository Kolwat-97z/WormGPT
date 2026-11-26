import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type ConversationSummary } from '../api'
import { formatRelative } from '../lib/format'

export default function HistoryPage() {
  const [items, setItems] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .conversations()
      .then((list) => {
        if (!cancelled) setItems(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load history.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function remove(id: string) {
    setDeletingId(id)
    setError(null)
    try {
      await api.deleteConversation(id)
      setItems((previous) => previous.filter((item) => item.id !== id))
      setConfirmingId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete this conversation.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <div className="page-heading">
          <h1 className="page-title">Conversation history</h1>
          <p className="page-sub">
            {items.length === 0
              ? 'Past sessions will appear here.'
              : `${items.length} ${items.length === 1 ? 'session' : 'sessions'} saved in this app.`}
          </p>
        </div>
        <Link to="/chat" className="button primary small">
          New chat
        </Link>
      </header>

      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}

      {loading && <p className="muted">Loading conversations…</p>}

      {!loading && items.length === 0 && (
        <div className="empty-state card">
          <h2>No conversations yet</h2>
          <p className="muted">Start a chat and it will be saved here automatically.</p>
          <Link to="/chat" className="button primary">
            Start a chat
          </Link>
        </div>
      )}

      <ul className="history-list">
        {items.map((item) => (
          <li key={item.id} className="history-card">
            <Link to={`/chat/${item.id}`} className="history-main">
              <h2 className="history-title">{item.title}</h2>
              <p className="history-preview">{item.preview || 'No messages yet'}</p>
              <p className="history-meta">
                <span>
                  {item.messageCount} {item.messageCount === 1 ? 'message' : 'messages'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatRelative(item.updatedAt)}</span>
              </p>
            </Link>

            <div className="history-actions">
              {confirmingId === item.id ? (
                <>
                  <button
                    type="button"
                    className="button danger small"
                    onClick={() => remove(item.id)}
                    disabled={deletingId === item.id}
                  >
                    {deletingId === item.id ? 'Deleting…' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    className="button ghost small"
                    onClick={() => setConfirmingId(null)}
                    disabled={deletingId === item.id}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="button ghost small"
                  onClick={() => setConfirmingId(item.id)}
                >
                  Delete
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
