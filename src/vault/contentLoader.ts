import matter from 'gray-matter'

export async function loadNoteContent(
  root: FileSystemDirectoryHandle,
  nodeId: string,
): Promise<string> {
  const segments = nodeId.split('/')
  let dir: FileSystemDirectoryHandle = root
  for (let i = 0; i < segments.length - 1; i++) {
    dir = await dir.getDirectoryHandle(segments[i])
  }
  const filename = segments[segments.length - 1]
  // nodeId is lowercased but the actual filename may have different casing —
  // iterate entries to find the matching file case-insensitively
  for await (const [name, entry] of dir) {
    if (entry.kind === 'file' && name.toLowerCase() === filename) {
      const file = await (entry as FileSystemFileHandle).getFile()
      const raw = await file.text()
      return matter(raw).content
    }
  }
  throw new Error(`Note not found: ${nodeId}`)
}
