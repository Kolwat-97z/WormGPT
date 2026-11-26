import express, { type NextFunction, type Request, type Response } from 'express'
import { createServer as createViteServer } from 'vite'
import {
  addMessage,
  createConversation,
  deleteConversation,
  getConversation,
  getMessages,
  getSettings,
  listConversations,
  saveSettings,
  titleFromMessage,
} from './db'
import { modelName, providerMode, streamReply } from './ai'

const PORT = Number(process.env.PORT || 3000)

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

const asyncHandler =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next)
  }

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/status', (_req, res) => {
  res.json({ mode: providerMode(), model: modelName() })
})

app.get('/api/conversations', (_req, res) => {
  res.json(listConversations())
})

app.get('/api/conversations/:id', (req, res) => {
  const conversation = getConversation(req.params.id)
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' })
    return
  }
  res.json({ conversation, messages: getMessages(conversation.id) })
})

app.delete('/api/conversations/:id', (req, res) => {
  if (!deleteConversation(req.params.id)) {
    res.status(404).json({ error: 'Conversation not found.' })
    return
  }
  res.json({ ok: true })
})

app.get('/api/settings', (_req, res) => {
  res.json(getSettings())
})

app.put('/api/settings', (req, res) => {
  res.json(saveSettings(req.body ?? {}))
})

app.post(
  '/api/chat',
  asyncHandler(async (req, res) => {
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : ''
    if (!content) {
      res.status(400).json({ error: 'Message content is required.' })
      return
    }
    if (content.length > 20000) {
      res.status(400).json({ error: 'Message is too long (20,000 character limit).' })
      return
    }

    const requestedId = typeof req.body?.conversationId === 'string' ? req.body.conversationId : ''
    let conversation = requestedId ? getConversation(requestedId) : null
    if (requestedId && !conversation) {
      res.status(404).json({ error: 'Conversation not found.' })
      return
    }
    if (!conversation) {
      conversation = createConversation(titleFromMessage(content))
    }

    const conversationId = conversation.id
    addMessage(conversationId, 'user', content)
    const settings = getSettings()
    const history = getMessages(conversationId)

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders()

    // Watch the response, not the request: an IncomingMessage emits "close"
    // as soon as its body has been consumed, which would abort every stream.
    let closed = false
    res.on('close', () => {
      closed = true
    })

    const send = (event: string, data: unknown) => {
      if (closed || res.writableEnded) return
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    }

    send('meta', { conversationId, title: conversation.title })

    let reply = ''
    try {
      for await (const chunk of streamReply(history, settings)) {
        if (closed) break
        reply += chunk
        send('delta', { text: chunk })
      }
      if (reply.trim()) {
        const message = addMessage(conversationId, 'assistant', reply)
        send('done', { messageId: message.id, conversationId })
      } else if (!closed) {
        send('error', { message: 'The model returned an empty response.' })
      }
    } catch (error) {
      if (reply.trim()) addMessage(conversationId, 'assistant', reply)
      const message = error instanceof Error ? error.message : 'The model request failed.'
      send('error', { message })
    } finally {
      if (!res.writableEnded) res.end()
    }
  }),
)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' })
})

// Vite runs in middleware mode so the browser only ever talks to port 3000.
const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: 'spa',
})
app.use(vite.middlewares)

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Unexpected server error.'
  console.error('[api]', message)
  if (!res.headersSent) res.status(500).json({ error: message })
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DevAssist listening on http://0.0.0.0:${PORT} (${providerMode()} mode)`)
})
