import { useEffect, useState } from 'react'
import { api, type AssistantSettings, type ProviderStatus } from '../api'

const temperatureLabel = (value: number) => {
  if (value < 0.5) return 'Precise'
  if (value < 1.1) return 'Balanced'
  return 'Creative'
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<AssistantSettings | null>(null)
  const [draft, setDraft] = useState<AssistantSettings | null>(null)
  const [status, setStatus] = useState<ProviderStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.settings(), api.status()])
      .then(([loadedSettings, loadedStatus]) => {
        if (cancelled) return
        setSettings(loadedSettings)
        setDraft(loadedSettings)
        setStatus(loadedStatus)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load settings.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 2500)
    return () => window.clearTimeout(timer)
  }, [saved])

  const dirty = Boolean(settings && draft && JSON.stringify(settings) !== JSON.stringify(draft))

  function update(patch: Partial<AssistantSettings>) {
    setDraft((previous) => (previous ? { ...previous, ...patch } : previous))
    setSaved(false)
  }

  async function save() {
    if (!draft) return
    setSaving(true)
    setError(null)
    try {
      const next = await api.saveSettings(draft)
      setSettings(next)
      setDraft(next)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <div className="page-heading">
          <h1 className="page-title">Model settings</h1>
          <p className="page-sub">Parameters applied to every new reply.</p>
        </div>
      </header>

      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}

      {loading && <p className="muted">Loading settings…</p>}

      {draft && (
        <>
          <section className="card">
            <h2 className="card-title">Model provider</h2>
            {status?.mode === 'provider' ? (
              <p className="muted">
                Connected to <strong>{status.model}</strong>.
              </p>
            ) : (
              <p className="muted">
                No provider connected — replies come from an offline demo. Add an{' '}
                <code>OPENAI_API_KEY</code> secret for this app to connect a model.
              </p>
            )}
          </section>

          <section className="card">
            <div className="field">
              <div className="field-head">
                <label htmlFor="temperature" className="field-label">
                  Creativity
                </label>
                <span className="field-value">
                  {draft.temperature.toFixed(1)} · {temperatureLabel(draft.temperature)}
                </span>
              </div>
              <input
                id="temperature"
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={draft.temperature}
                onChange={(event) => update({ temperature: Number(event.target.value) })}
              />
              <p className="field-hint">
                Lower values stay close to the facts; higher values explore more options.
              </p>
            </div>

            <div className="field">
              <div className="field-head">
                <label htmlFor="maxTokens" className="field-label">
                  Response length
                </label>
                <span className="field-value">{draft.maxTokens} tokens</span>
              </div>
              <input
                id="maxTokens"
                type="range"
                min={256}
                max={4096}
                step={64}
                value={draft.maxTokens}
                onChange={(event) => update({ maxTokens: Number(event.target.value) })}
              />
              <p className="field-hint">Upper bound on how long a single reply can be.</p>
            </div>

            <div className="field">
              <div className="field-head">
                <label htmlFor="systemPrompt" className="field-label">
                  System instructions
                </label>
                <span className="field-value">{draft.systemPrompt.length} / 8000</span>
              </div>
              <textarea
                id="systemPrompt"
                rows={9}
                value={draft.systemPrompt}
                maxLength={8000}
                onChange={(event) => update({ systemPrompt: event.target.value })}
              />
              <p className="field-hint">
                Sets the assistant's role, tone, and what it should refuse.
              </p>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="button primary"
                onClick={save}
                disabled={!dirty || saving}
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              {saved && <span className="saved-badge">Saved</span>}
            </div>
          </section>
        </>
      )}
    </section>
  )
}
