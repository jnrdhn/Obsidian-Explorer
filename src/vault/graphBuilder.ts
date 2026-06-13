import type { VaultGraph } from '../types'
import { walkVault } from './walker'
import { parseNote } from './parser'

export async function buildVaultGraph(
  root: FileSystemDirectoryHandle,
  onProgress?: (parsed: number, total: number) => void,
): Promise<{ graph: VaultGraph; fileMtimes: Map<string, number> }> {
  // First pass: collect all file handles and count total
  const entries: Array<{ handle: FileSystemFileHandle; relativePath: string }> = []
  for await (const entry of walkVault(root)) {
    entries.push(entry)
  }
  const total = entries.length

  const graph: VaultGraph = {
    nodes: new Map(),
    adjacency: new Map(),
  }
  const fileMtimes: Map<string, number> = new Map()
  // titleToId for wikilink resolution (case-insensitive title → nodeId)
  const titleToId = new Map<string, string>()
  // outgoing links per node (nodeId → link targets as raw titles)
  const outgoingLinks = new Map<string, string[]>()

  // Second pass: parse each file
  for (let i = 0; i < entries.length; i++) {
    const { handle, relativePath } = entries[i]
    const file = await handle.getFile()
    const raw = await file.text()
    const { node, links } = parseNote(raw, relativePath)

    graph.nodes.set(node.id, { ...node })
    graph.adjacency.set(node.id, new Set())
    fileMtimes.set(node.id, file.lastModified)
    titleToId.set(node.title.toLowerCase(), node.id)
    outgoingLinks.set(node.id, links)

    if ((i + 1) % 50 === 0 || i + 1 === total) {
      onProgress?.(i + 1, total)
    }
  }

  // Third pass: build undirected adjacency from outgoing links
  for (const [sourceId, links] of outgoingLinks) {
    for (const linkTarget of links) {
      const targetId = titleToId.get(linkTarget.toLowerCase())
      if (!targetId || targetId === sourceId) continue

      graph.adjacency.get(sourceId)!.add(targetId)
      if (!graph.adjacency.has(targetId)) {
        graph.adjacency.set(targetId, new Set())
      }
      graph.adjacency.get(targetId)!.add(sourceId)
    }
  }

  return { graph, fileMtimes }
}
