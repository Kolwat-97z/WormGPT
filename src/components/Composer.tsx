import { useRef, type KeyboardEvent } from 'react'

interface ComposerProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  disabled?: boolean
}

export default function Composer({ value, onChange, onSend, disabled = false }: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  function resize() {
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 168)}px`
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!disabled && value.trim()) onSend()
    }
  }

  return (
    <div className="composer">
      <textarea
        ref={textareaRef}
        className="composer-input"
        rows={1}
        value={value}
        placeholder="Ask about code, tests, or a bug…"
        aria-label="Message"
        onChange={(event) => {
          onChange(event.target.value)
          resize()
        }}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        className="button primary send"
        onClick={onSend}
        disabled={disabled || !value.trim()}
      >
        {disabled ? 'Sending…' : 'Send'}
      </button>
    </div>
  )
}
