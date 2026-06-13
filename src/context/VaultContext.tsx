import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { VaultGraph, AppSettings } from '../types'
import { buildVaultGraph } from '../vault/graphBuilder'
import { loadNoteContent } from '../vault/contentLoader'
import { resolveHomeNote } from '../vault/homeResolver'
import { saveVaultHandle, loadVaultHandle } from '../store/db'

type LoadingState = 'idle' | 'requesting_permission' | 'parsing' | 'ready' | 'error'

interface VaultContextValue {
  graph: VaultGraph | null
  rootHandle: FileSystemDirectoryHandle | null
  homeNodeId: string
  loadingState: LoadingState
  parseProgress: { parsed: number; total: number }
  error: string | null
  openVault: () => Promise<void>
  loadContent: (nodeId: string) => Promise<string>
  clearVault: () => void
}

const VaultContext = createContext<VaultContextValue | null>(null)

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext)
  if (!ctx) throw new Error('useVault must be used inside VaultProvider')
  return ctx
}

interface VaultProviderProps {
  children: React.ReactNode
  settings: AppSettings
}

export function VaultProvider({ children, settings }: VaultProviderProps) {
  const [graph, setGraph] = useState<VaultGraph | null>(null)
  const [rootHandle, setRootHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [homeNodeId, setHomeNodeId] = useState('')
  const [loadingState, setLoadingState] = useState<LoadingState>('idle')
  const [parseProgress, setParseProgress] = useState({ parsed: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)
  const fileMtimesRef = useRef<Map<string, number>>(new Map())

  const buildGraph = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      setLoadingState('parsing')
      setParseProgress({ parsed: 0, total: 0 })
      try {
        const { graph: g, fileMtimes } = await buildVaultGraph(handle, (parsed, total) => {
          setParseProgress({ parsed, total })
        })
        fileMtimesRef.current = fileMtimes
        const home = resolveHomeNote(g, settings, fileMtimes)
        setGraph(g)
        setHomeNodeId(home)
        setRootHandle(handle)
        setLoadingState('ready')
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
        setLoadingState('error')
      }
    },
    [settings],
  )

  // Restore persisted handle on mount
  useEffect(() => {
    ;(async () => {
      const handle = await loadVaultHandle()
      if (!handle) return
      try {
        const permission = await handle.queryPermission({ mode: 'read' })
        if (permission === 'granted') {
          await buildGraph(handle)
        } else if (permission === 'prompt') {
          const requested = await handle.requestPermission({ mode: 'read' })
          if (requested === 'granted') await buildGraph(handle)
        }
      } catch {
        // Handle may be stale/invalid — ignore
      }
    })()
  }, [buildGraph])

  const openVault = useCallback(async () => {
    setLoadingState('requesting_permission')
    try {
      const handle = await window.showDirectoryPicker({ mode: 'read' })
      await saveVaultHandle(handle)
      await buildGraph(handle)
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setLoadingState('idle')
      } else {
        setError(err instanceof Error ? err.message : String(err))
        setLoadingState('error')
      }
    }
  }, [buildGraph])

  const loadContent = useCallback(
    async (nodeId: string): Promise<string> => {
      if (!rootHandle) throw new Error('No vault open')
      const content = await loadNoteContent(rootHandle, nodeId)
      if (graph) {
        const node = graph.nodes.get(nodeId)
        if (node) node.content = content
      }
      return content
    },
    [rootHandle, graph],
  )

  const clearVault = useCallback(() => {
    setGraph(null)
    setRootHandle(null)
    setHomeNodeId('')
    setLoadingState('idle')
    setError(null)
  }, [])

  return (
    <VaultContext.Provider
      value={{
        graph,
        rootHandle,
        homeNodeId,
        loadingState,
        parseProgress,
        error,
        openVault,
        loadContent,
        clearVault,
      }}
    >
      {children}
    </VaultContext.Provider>
  )
}
