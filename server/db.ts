import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import Database from 'better-sqlite3'

export type Role = 'user' | 'assistant'

export interface ConversationSummary {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messageCount: number
  preview: string
}

export interface Message {
  id: string
  conversationId: string
  role: Role
  content: string
  createdAt: number
}

export interface Settings {
  temperature: number
  maxTokens: number
  systemPrompt: string
}

export const DEFAULT_SYSTEM_PROMPT = `You are DevAssist, a coding and QA assistant.

Help with software development: explaining code, debugging, reviewing changes, writing tests, and reasoning about requirements and edge cases. Be concise and concrete — prefer short explanations and runnable examples over long prose.

Decline requests to build malware, steal credentials or data, bypass security controls, or otherwise cause harm. When a request is ambiguous, ask a clarifying question instead of guessing.`

export const DEFAULT_SETTINGS: Settings = {
  temperature: 0.3,
  maxTokens: 1200,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
}

const dbFile = process.env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'app.db')
fs.mkdirSync(path.dirname(dbFile), { recursive: true })

const db = new Database(dbFile)
db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`)

const SETTINGS_KEY = 'assistant'

const settingsRow = db.prepare('SELECT value FROM settings WHERE key = ?').get(SETTINGS_KEY) as
  | { value: string }
  | undefined

if (!settingsRow) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(
    SETTINGS_KEY,
    JSON.stringify(DEFAULT_SETTINGS),
  )
}

interface ConversationRow {
  id: string
  title: string
  created_at: number
  updated_at: number
  message_count: number
  preview: string
}

const toSummary = (row: ConversationRow): ConversationSummary => ({
  id: row.id,
  title: row.title,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  messageCount: row.message_count,
  preview: row.preview,
})

const SUMMARY_SQL = `
  SELECT c.id, c.title, c.created_at, c.updated_at,
    (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
    COALESCE((
      SELECT m.content FROM messages m
      WHERE m.conversation_id = c.id
      ORDER BY m.created_at DESC LIMIT 1
    ), '') AS preview
  FROM conversations c
`

export function listConversations(): ConversationSummary[] {
  const rows = db
    .prepare(`${SUMMARY_SQL} ORDER BY c.updated_at DESC`)
    .all() as ConversationRow[]
  return rows.map(toSummary)
}

export function getConversation(id: string): ConversationSummary | null {
  const row = db.prepare(`${SUMMARY_SQL} WHERE c.id = ?`).get(id) as ConversationRow | undefined
  return row ? toSummary(row) : null
}

export function getMessages(conversationId: string): Message[] {
  const rows = db
    .prepare(
      `SELECT id, conversation_id, role, content, created_at
       FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC`,
    )
    .all(conversationId) as Array<{
    id: string
    conversation_id: string
    role: Role
    content: string
    created_at: number
  }>
  return rows.map((r) => ({
    id: r.id,
    conversationId: r.conversation_id,
    role: r.role,
    content: r.content,
    createdAt: r.created_at,
  }))
}

export function createConversation(title: string): ConversationSummary {
  const now = Date.now()
  const id = randomUUID()
  db.prepare('INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)').run(
    id,
    title,
    now,
    now,
  )
  return { id, title, createdAt: now, updatedAt: now, messageCount: 0, preview: '' }
}

export function deleteConversation(id: string): boolean {
  const result = db.prepare('DELETE FROM conversations WHERE id = ?').run(id)
  return result.changes > 0
}

export function addMessage(conversationId: string, role: Role, content: string): Message {
  const now = Date.now()
  const id = randomUUID()
  db.prepare(
    'INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, conversationId, role, content, now)
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId)
  return { id, conversationId, role, content, createdAt: now }
}

export function getSettings(): Settings {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(SETTINGS_KEY) as {
    value: string
  }
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(row.value) as Partial<Settings>) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function saveSettings(input: Partial<Settings>): Settings {
  const current = getSettings()
  const next: Settings = {
    temperature:
      typeof input.temperature === 'number' && Number.isFinite(input.temperature)
        ? clamp(input.temperature, 0, 2)
        : current.temperature,
    maxTokens:
      typeof input.maxTokens === 'number' && Number.isFinite(input.maxTokens)
        ? Math.round(clamp(input.maxTokens, 64, 8192))
        : current.maxTokens,
    systemPrompt:
      typeof input.systemPrompt === 'string' ? input.systemPrompt.slice(0, 8000) : current.systemPrompt,
  }
  db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(JSON.stringify(next), SETTINGS_KEY)
  return next
}

export function titleFromMessage(content: string): string {
  const firstLine = content.trim().split('\n')[0].trim()
  if (!firstLine) return 'New conversation'
  return firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine
}
