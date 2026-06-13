import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from 'react'
import type { NavState, NavAction, VaultGraph, GestureEvent } from '../types'
import { navReducer, initialNavState, ring1Count } from '../state/navReducer'
import { useGesture } from './GestureContext'

interface NavContextValue {
  navState: NavState
  dispatch: (action: NavAction) => void
  highlightedNodeIdRef: React.MutableRefObject<string | null>
}

const NavContext = createContext<NavContextValue | null>(null)

export function useNav(): NavContextValue {
  const ctx = useContext(NavContext)
  if (!ctx) throw new Error('useNav must be used inside NavProvider')
  return ctx
}

interface NavProviderProps {
  children: React.ReactNode
  graph: VaultGraph | null
  homeNodeId: string
}

export function NavProvider({ children, graph, homeNodeId }: NavProviderProps) {
  const graphRef = useRef(graph)
  graphRef.current = graph

  const [navState, dispatchRaw] = useReducer(
    (state: NavState, action: NavAction) => navReducer(state, action, graphRef.current ?? undefined),
    initialNavState,
  )
  const navStateRef = useRef(navState)
  navStateRef.current = navState

  const highlightedNodeIdRef = useRef<string | null>(null)
  const { subscribe } = useGesture()

  // Set home node when graph first loads
  useEffect(() => {
    if (homeNodeId && homeNodeId !== navState.focusedNodeId) {
      dispatchRaw({ type: 'SET_FOCUS', nodeId: homeNodeId })
    }
  }, [homeNodeId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Map gesture events to nav actions
  const onGestureEvent = useCallback(
    (event: GestureEvent) => {
      const g = graphRef.current
      const state = navStateRef.current
      const count = g ? ring1Count(state, g) : 0

      switch (event.type) {
        case 'confirm': {
          const highlighted = highlightedNodeIdRef.current
          if (highlighted && g?.nodes.has(highlighted)) {
            dispatchRaw({ type: 'CONFIRM', highlightedNodeId: highlighted })
          }
          break
        }
        case 'back':
          dispatchRaw({ type: 'BACK' })
          break
        case 'go_to_root':
          dispatchRaw({ type: 'SET_FOCUS', nodeId: homeNodeId })
          break
        case 'cycle_cw':
          dispatchRaw({ type: 'CYCLE_CW', ring1Count: count })
          break
        case 'cycle_ccw':
          dispatchRaw({ type: 'CYCLE_CCW', ring1Count: count })
          break
        case 'toggle_mode':
          dispatchRaw({ type: 'TOGGLE_MODE' })
          break
        case 'open_panel':
          dispatchRaw({ type: 'OPEN_PANEL' })
          break
        case 'close_panel':
          dispatchRaw({ type: 'CLOSE_PANEL' })
          break
        case 'aim':
          // aim is handled by the canvas renderer directly from trackedHandRef
          break
      }
    },
    [],
  )

  useEffect(() => {
    return subscribe(onGestureEvent)
  }, [subscribe, onGestureEvent])

  return (
    <NavContext.Provider
      value={{ navState, dispatch: dispatchRaw, highlightedNodeIdRef }}
    >
      {children}
    </NavContext.Provider>
  )
}
