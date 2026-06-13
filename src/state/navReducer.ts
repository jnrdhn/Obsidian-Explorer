import type { NavState, NavAction, HistoryEntry, VaultGraph } from '../types'

export const initialNavState: NavState = {
  mode: 'RadialNav_BFS',
  focusedNodeId: '',
  historyStack: [],
  carouselOffset: 0,
  contentPanelOpen: false,
}

function ring1Count(state: NavState, graph: VaultGraph): number {
  return graph.adjacency.get(state.focusedNodeId)?.size ?? 0
}

export function navReducer(state: NavState, action: NavAction, _graph?: VaultGraph): NavState {
  switch (action.type) {
    case 'AIM':
      return state

    case 'CONFIRM': {
      const entry: HistoryEntry = {
        nodeId: state.focusedNodeId,
        carouselOffset: state.carouselOffset,
      }
      return {
        ...state,
        focusedNodeId: action.highlightedNodeId,
        historyStack: [...state.historyStack, entry],
        carouselOffset: 0,
      }
    }

    case 'BACK': {
      if (state.historyStack.length === 0) return state
      const prev = state.historyStack[state.historyStack.length - 1]
      return {
        ...state,
        focusedNodeId: prev.nodeId,
        carouselOffset: prev.carouselOffset,
        historyStack: state.historyStack.slice(0, -1),
      }
    }

    case 'CYCLE_CW': {
      const count = action.ring1Count
      if (count === 0) return state
      return { ...state, carouselOffset: (state.carouselOffset + 1) % count }
    }

    case 'CYCLE_CCW': {
      const count = action.ring1Count
      if (count === 0) return state
      return { ...state, carouselOffset: (state.carouselOffset - 1 + count) % count }
    }

    case 'TOGGLE_MODE':
      return {
        ...state,
        mode: state.mode === 'RadialNav_BFS' ? 'RadialNav_DFS' : 'RadialNav_BFS',
        carouselOffset: 0,
      }

    case 'OPEN_PANEL':
      return { ...state, contentPanelOpen: true }

    case 'CLOSE_PANEL':
      return { ...state, contentPanelOpen: false }

    case 'SET_FOCUS':
      return {
        ...state,
        focusedNodeId: action.nodeId,
        historyStack: [],
        carouselOffset: 0,
        contentPanelOpen: false,
      }

    default:
      return state
  }
}

export function reduce(state: NavState, action: NavAction, _graph?: VaultGraph): NavState {
  return navReducer(state, action)
}

export { ring1Count }
