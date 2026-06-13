import type { VaultGraph, AppSettings } from '../types'

export function resolveHomeNote(
  graph: VaultGraph,
  settings: AppSettings,
  fileMtimes: Map<string, number>,
): string {
  if (graph.nodes.size === 0) return ''

  if (settings.homeNotePath) {
    const id = settings.homeNotePath.toLowerCase().replace(/\\/g, '/').replace(/^\//, '')
    if (graph.nodes.has(id)) return id
  }

  // Fall back to most-recently-modified note
  let latestId = ''
  let latestMtime = -1
  for (const [id, mtime] of fileMtimes) {
    if (mtime > latestMtime) {
      latestMtime = mtime
      latestId = id
    }
  }
  return latestId
}
