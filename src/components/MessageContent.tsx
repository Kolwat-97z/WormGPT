import { Fragment, type ReactNode } from 'react'

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g
  let lastIndex = 0
  let index = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index))
    const token = match[0]
    if (token.startsWith('`')) {
      nodes.push(<code key={`${keyPrefix}-c${index++}`}>{token.slice(1, -1)}</code>)
    } else {
      nodes.push(<strong key={`${keyPrefix}-b${index++}`}>{token.slice(2, -2)}</strong>)
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

/** Minimal markdown rendering: fenced code blocks, inline code and bold. */
export default function MessageContent({ content }: { content: string }) {
  const parts = content.split('```')

  return (
    <div className="message-content">
      {parts.map((part, partIndex) => {
        if (partIndex % 2 === 1) {
          const [firstLine, ...rest] = part.split('\n')
          const language = firstLine.trim()
          const code = (language ? rest.join('\n') : part.slice(firstLine.length)).replace(/\n$/, '')
          return (
            <pre className="code-block" key={`code-${partIndex}`}>
              {language && <span className="code-lang">{language}</span>}
              <code>{code || firstLine}</code>
            </pre>
          )
        }

        const paragraphs = part.split(/\n{2,}/).filter((paragraph) => paragraph.trim().length > 0)
        if (paragraphs.length === 0) return null

        return (
          <Fragment key={`text-${partIndex}`}>
            {paragraphs.map((paragraph, paragraphIndex) => (
              <p key={paragraphIndex}>
                {renderInline(paragraph, `${partIndex}-${paragraphIndex}`)}
              </p>
            ))}
          </Fragment>
        )
      })}
    </div>
  )
}
