import type { ReactNode } from 'react'

const WIKILINK_SPLIT = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g

export function renderWithWikilinks(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  WIKILINK_SPLIT.lastIndex = 0
  while ((match = WIKILINK_SPLIT.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    const displayText = match[2] ?? match[1]
    parts.push(
      <span key={match.index} className="wikilink" title={match[1]}>
        {displayText}
      </span>,
    )
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts
}
