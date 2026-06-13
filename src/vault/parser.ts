import matter from 'gray-matter'
import type { VaultNode } from '../types'

const WIKILINK_RE = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g
const INLINE_TAG_RE = /(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]*)/g
const MARKDOWN_STRIP_RE = /[#*_[\]`>|]/g

function normalizeId(relativePath: string): string {
  return relativePath.toLowerCase().replace(/\\/g, '/').replace(/^\//, '')
}

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(MARKDOWN_STRIP_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseNote(
  raw: string,
  relativePath: string,
): { node: Omit<VaultNode, 'content'>; links: string[] } {
  const { data: fm, content: body } = matter(raw)

  const filename = relativePath.split('/').pop()!.replace(/\.md$/i, '')
  const title: string =
    typeof fm.title === 'string' && fm.title.trim() ? fm.title.trim() : filename

  // Tags: frontmatter array or comma-string + inline #tags from body
  const fmTags: string[] = Array.isArray(fm.tags)
    ? fm.tags.map(String)
    : typeof fm.tags === 'string'
      ? fm.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
      : []

  const inlineTags: string[] = []
  for (const match of body.matchAll(INLINE_TAG_RE)) {
    inlineTags.push(match[1])
  }
  const tags = [...new Set([...fmTags, ...inlineTags])]

  // Wikilinks
  const links: string[] = []
  for (const match of body.matchAll(WIKILINK_RE)) {
    links.push(match[1].trim())
  }

  const preview = stripMarkdown(body).slice(0, 150)

  return {
    node: {
      id: normalizeId(relativePath),
      title,
      path: relativePath,
      tags,
      preview,
    },
    links,
  }
}
