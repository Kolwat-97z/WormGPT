import type { Message, Settings } from './db'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const modelName = () => process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'

const apiKey = () => process.env.OPENAI_API_KEY?.trim() || ''

/** True when a model provider credential is present. */
export const providerConfigured = () => apiKey().length > 0

export const providerMode = (): 'provider' | 'demo' => (providerConfigured() ? 'provider' : 'demo')

const baseUrl = () => (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '')

const MAX_CONTEXT_MESSAGES = 20

function buildPrompt(messages: Message[], settings: Settings) {
  return [
    { role: 'system', content: settings.systemPrompt },
    ...messages
      .slice(-MAX_CONTEXT_MESSAGES)
      .map((m) => ({ role: m.role, content: m.content })),
  ]
}

/**
 * Streams the assistant reply as plain text chunks.
 * Throws when a configured provider fails so the caller can surface the error.
 */
export async function* streamReply(
  messages: Message[],
  settings: Settings,
): AsyncGenerator<string> {
  if (!providerConfigured()) {
    yield* demoReply(messages, settings)
    return
  }

  const response = await fetch(`${baseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey()}`,
    },
    body: JSON.stringify({
      model: modelName(),
      messages: buildPrompt(messages, settings),
      temperature: settings.temperature,
      max_tokens: settings.maxTokens,
      stream: true,
    }),
  })

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => '')
    throw new Error(
      `The model provider returned ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`,
    )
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
      const chunk = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      boundary = buffer.indexOf('\n\n')

      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data) continue
        if (data === '[DONE]') return
        try {
          const parsed = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string } }>
          }
          const text = parsed.choices?.[0]?.delta?.content
          if (text) yield text
        } catch {
          // Ignore keep-alive or malformed frames.
        }
      }
    }
  }
}

/**
 * Deterministic reply used when no provider credential is configured, so the
 * interface stays usable. It is clearly labelled as a canned response.
 */
async function* demoReply(messages: Message[], settings: Settings): AsyncGenerator<string> {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? ''
  const excerpt = lastUser.trim().replace(/\s+/g, ' ').slice(0, 240)
  const reply = `**Offline demo mode.** No model provider is connected yet, so this is a canned response, not a real answer.

You asked: "${excerpt}"

To get real answers, add an \`OPENAI_API_KEY\` secret for this app (optionally \`OPENAI_BASE_URL\` and \`OPENAI_MODEL\`). This assistant will then answer using the system instructions and parameters from **Settings**.

**Parameters currently in effect**
- Temperature: ${settings.temperature}
- Max response tokens: ${settings.maxTokens}
- System instructions: ${settings.systemPrompt.length} characters`

  for (const chunk of reply.match(/[\s\S]{1,16}/g) ?? []) {
    await sleep(16)
    yield chunk
  }
}
