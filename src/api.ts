export interface ConversationSummary {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messageCount: number
  preview: string
}

export interface ChatMessage {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

export interface AssistantSettings {
  temperature: number
  maxTokens: number
  systemPrompt: string
}

export interface ProviderStatus {
  mode: 'provider' | 'demo'
  model: string
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { error?: string }
      if (body?.error) message = body.error
    } catch {
      // Keep the status-based message.
    }
    throw new Error(message)
  }
  return (await response.json()) as T
}

export const api = {
  status: () => request<ProviderStatus>('/api/status'),
  conversations: () => request<ConversationSummary[]>('/api/conversations'),
  conversation: (id: string) =>
    request<{ conversation: ConversationSummary; messages: ChatMessage[] }>(
      `/api/conversations/${encodeURIComponent(id)}`,
    ),
  deleteConversation: (id: string) =>
    request<{ ok: true }>(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  settings: () => request<AssistantSettings>('/api/settings'),
  saveSettings: (settings: AssistantSettings) =>
    request<AssistantSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
}

export interface ChatHandlers {
  onMeta: (meta: { conversationId: string; title: string }) => void
  onDelta: (text: string) => void
  onDone: (result: { messageId: string; conversationId: string }) => void
  onError: (message: string) => void
}

/**
 * Sends a message and consumes the server-sent event stream.
 * Resolves when the stream ends, whether it succeeded or failed.
 */
export async function streamChat(
  payload: { conversationId?: string; content: string },
  handlers: ChatHandlers,
): Promise<void> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok || !response.body) {
    let message = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { error?: string }
      if (body?.error) message = body.error
    } catch {
      // Keep the status-based message.
    }
    handlers.onError(message)
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary = buffer.indexOf('\n\n')
    while (boundary !== -1) {
      const frame = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      boundary = buffer.indexOf('\n\n')

      const lines = frame.split('\n')
      const eventLine = lines.find((line) => line.startsWith('event:'))
      const dataLine = lines.find((line) => line.startsWith('data:'))
      if (!dataLine) continue

      const event = eventLine ? eventLine.slice(6).trim() : 'message'
      let data: Record<string, unknown>
      try {
        data = JSON.parse(dataLine.slice(5).trim()) as Record<string, unknown>
      } catch {
        continue
      }

      if (event === 'meta') {
        handlers.onMeta(data as { conversationId: string; title: string })
      } else if (event === 'delta') {
        handlers.onDelta(String(data.text ?? ''))
      } else if (event === 'done') {
        handlers.onDone(data as { messageId: string; conversationId: string })
      } else if (event === 'error') {
        handlers.onError(String(data.message ?? 'The model request failed.'))
      }
    }
  }
}
