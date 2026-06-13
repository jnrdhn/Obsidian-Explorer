import { describe, it, expect } from 'vitest'
import { parseNote } from '../vault/parser'

describe('parseNote', () => {
  it('extracts title from frontmatter', () => {
    const raw = `---\ntitle: My Note\n---\nBody text.`
    const { node } = parseNote(raw, 'notes/my-note.md')
    expect(node.title).toBe('My Note')
  })

  it('falls back to filename when no title in frontmatter', () => {
    const raw = `---\ntags: [foo]\n---\nBody text.`
    const { node } = parseNote(raw, 'notes/hello-world.md')
    expect(node.title).toBe('hello-world')
  })

  it('merges frontmatter tags and inline tags', () => {
    const raw = `---\ntags: [alpha, beta]\n---\nSee also #gamma and #delta here.`
    const { node } = parseNote(raw, 'test.md')
    expect(node.tags).toContain('alpha')
    expect(node.tags).toContain('gamma')
    expect(node.tags).toContain('delta')
    expect(node.tags.length).toBe(4)
  })

  it('parses frontmatter tags as comma-string', () => {
    const raw = `---\ntags: alpha, beta\n---\nBody.`
    const { node } = parseNote(raw, 'test.md')
    expect(node.tags).toContain('alpha')
    expect(node.tags).toContain('beta')
  })

  it('deduplicates tags', () => {
    const raw = `---\ntags: [foo]\n---\n#foo is repeated.`
    const { node } = parseNote(raw, 'test.md')
    expect(node.tags.filter(t => t === 'foo').length).toBe(1)
  })

  it('extracts wikilinks', () => {
    const raw = `---\n---\nSee [[Other Note]] and [[Third Note|alias]].`
    const { links } = parseNote(raw, 'test.md')
    expect(links).toContain('Other Note')
    expect(links).toContain('Third Note')
    expect(links).not.toContain('alias')
  })

  it('extracts wikilink without alias', () => {
    const raw = `---\n---\n[[Simple Link]]`
    const { links } = parseNote(raw, 'test.md')
    expect(links).toEqual(['Simple Link'])
  })

  it('strips markdown syntax from preview', () => {
    const raw = `---\n---\n# Heading\n**Bold** and *italic* text here.`
    const { node } = parseNote(raw, 'test.md')
    expect(node.preview).not.toContain('#')
    expect(node.preview).not.toContain('**')
    expect(node.preview.length).toBeGreaterThan(0)
  })

  it('truncates preview to 150 chars', () => {
    const longBody = `---\n---\n${'a'.repeat(300)}`
    const { node } = parseNote(longBody, 'test.md')
    expect(node.preview.length).toBeLessThanOrEqual(150)
  })

  it('normalizes id to lowercase with forward slashes', () => {
    const raw = `---\n---\nBody.`
    const { node } = parseNote(raw, 'Folder\\SubFolder\\Note.md')
    expect(node.id).toBe('folder/subfolder/note.md')
  })
})

describe('walkVault (mock)', () => {
  it('yields only .md files recursively', async () => {
    const { walkVault } = await import('../vault/walker')

    function makeFile(name: string): FileSystemFileHandle {
      return { kind: 'file', name } as unknown as FileSystemFileHandle
    }

    function makeDir(name: string, children: Map<string, FileSystemHandle>): FileSystemDirectoryHandle {
      const dir = {
        kind: 'directory',
        name,
        [Symbol.asyncIterator]: async function* () {
          for (const [n, e] of children) yield [n, e] as [string, FileSystemHandle]
        },
      }
      return dir as unknown as FileSystemDirectoryHandle
    }

    const subDir = makeDir('sub', new Map<string, FileSystemHandle>([
      ['note2.md', makeFile('note2.md') as unknown as FileSystemHandle],
      ['image.png', makeFile('image.png') as unknown as FileSystemHandle],
    ]))
    const root = makeDir('root', new Map<string, FileSystemHandle>([
      ['note1.md', makeFile('note1.md') as unknown as FileSystemHandle],
      ['readme.txt', makeFile('readme.txt') as unknown as FileSystemHandle],
      ['sub', subDir as unknown as FileSystemHandle],
    ]))

    const results: string[] = []
    for await (const { relativePath } of walkVault(root)) {
      results.push(relativePath)
    }
    expect(results).toContain('note1.md')
    expect(results).toContain('sub/note2.md')
    expect(results).not.toContain('readme.txt')
    expect(results).not.toContain('sub/image.png')
    expect(results.length).toBe(2)
  })
})
