import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Components } from 'react-markdown'
import { useVault } from '../context/VaultContext'
import { renderWithWikilinks } from './WikilinkRenderer'
import './ContentPanel.css'

interface ContentPanelProps {
  nodeId: string | null
  isOpen: boolean
}

const markdownComponents: Components = {
  p({ children }) {
    const processed = typeof children === 'string'
      ? renderWithWikilinks(children)
      : children
    return <p>{processed}</p>
  },
}

export default function ContentPanel({ nodeId, isOpen }: ContentPanelProps) {
  const { graph, loadContent } = useVault()
  const [content, setContent] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !nodeId) return
    const node = graph?.nodes.get(nodeId)
    if (node?.content) {
      setContent(node.content)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    loadContent(nodeId)
      .then(c => {
        setContent(c)
        setLoading(false)
      })
      .catch(err => {
        setError(err instanceof Error ? err.message : String(err))
        setLoading(false)
      })
  }, [isOpen, nodeId, graph, loadContent])

  const title = nodeId ? graph?.nodes.get(nodeId)?.title ?? nodeId : ''

  return (
    <div className={`content-panel ${isOpen ? 'open' : ''}`}>
      <div className="content-panel-header">
        <h1 className="content-panel-title">{title}</h1>
      </div>
      <div className="content-panel-body">
        {loading && <div className="content-panel-loading">Loading…</div>}
        {error && <div className="content-panel-error">Error: {error}</div>}
        {!loading && !error && content !== null && (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={markdownComponents}
          >
            {content}
          </ReactMarkdown>
        )}
      </div>
    </div>
  )
}
