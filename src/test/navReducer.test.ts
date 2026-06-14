import { describe, it, expect } from 'vitest'
import { navReducer, initialNavState } from '../state/navReducer'
import type { NavState, VaultGraph } from '../types'

function makeGraph(adjacency: Record<string, string[]>): VaultGraph {
  const nodes = new Map()
  const adj = new Map<string, Set<string>>()
  for (const [id, neighbors] of Object.entries(adjacency)) {
    nodes.set(id, { id, title: id, path: id, tags: [], preview: '' })
    adj.set(id, new Set(neighbors))
  }
  return { nodes, adjacency: adj }
}

const graph = makeGraph({ a: ['b', 'c'], b: ['a', 'd'], c: ['a'], d: ['b'] })

describe('navReducer', () => {
  it('SET_FOCUS sets focusedNodeId and clears history', () => {
    const state: NavState = { ...initialNavState, focusedNodeId: 'a', historyStack: [{ nodeId: 'x', carouselOffset: 0 }] }
    const next = navReducer(state, { type: 'SET_FOCUS', nodeId: 'b' })
    expect(next.focusedNodeId).toBe('b')
    expect(next.historyStack).toHaveLength(0)
    expect(next.contentPanelOpen).toBe(false)
  })

  it('CONFIRM pushes history and moves to highlighted node', () => {
    const state: NavState = { ...initialNavState, focusedNodeId: 'a' }
    const next = navReducer(state, { type: 'CONFIRM', highlightedNodeId: 'b' })
    expect(next.focusedNodeId).toBe('b')
    expect(next.historyStack).toHaveLength(1)
    expect(next.historyStack[0].nodeId).toBe('a')
    expect(next.carouselOffset).toBe(0)
  })

  it('BACK pops history stack', () => {
    const state: NavState = {
      ...initialNavState,
      focusedNodeId: 'b',
      historyStack: [{ nodeId: 'a', carouselOffset: 1 }],
    }
    const next = navReducer(state, { type: 'BACK' })
    expect(next.focusedNodeId).toBe('a')
    expect(next.historyStack).toHaveLength(0)
    expect(next.carouselOffset).toBe(1)
  })

  it('BACK is no-op when history is empty', () => {
    const state: NavState = { ...initialNavState, focusedNodeId: 'a' }
    const next = navReducer(state, { type: 'BACK' })
    expect(next).toBe(state)
  })

  it('TOGGLE_MODE switches BFS to DFS and resets carousel', () => {
    const state: NavState = { ...initialNavState, mode: 'RadialNav_BFS', carouselOffset: 3 }
    const next = navReducer(state, { type: 'TOGGLE_MODE' })
    expect(next.mode).toBe('RadialNav_DFS')
    expect(next.carouselOffset).toBe(0)
  })

  it('TOGGLE_MODE switches DFS back to BFS', () => {
    const state: NavState = { ...initialNavState, mode: 'RadialNav_DFS' }
    expect(navReducer(state, { type: 'TOGGLE_MODE' }).mode).toBe('RadialNav_BFS')
  })

  it('OPEN_PANEL and CLOSE_PANEL toggle contentPanelOpen', () => {
    const state = { ...initialNavState }
    expect(navReducer(state, { type: 'OPEN_PANEL' }).contentPanelOpen).toBe(true)
    const open = navReducer(state, { type: 'OPEN_PANEL' })
    expect(navReducer(open, { type: 'CLOSE_PANEL' }).contentPanelOpen).toBe(false)
  })

  it('CYCLE_CW wraps carousel offset in BFS mode', () => {
    const state: NavState = { ...initialNavState, focusedNodeId: 'a', carouselOffset: 1, mode: 'RadialNav_BFS' }
    const next = navReducer(state, { type: 'CYCLE_CW' }, graph)
    expect(next.carouselOffset).toBe(0) // (1+1) % 2 = 0
  })

  it('CYCLE_CCW wraps carousel offset backwards in BFS mode', () => {
    const g3 = makeGraph({ a: ['b', 'c', 'd'], b: ['a'], c: ['a'], d: ['a'] })
    const state: NavState = { ...initialNavState, focusedNodeId: 'a', carouselOffset: 0, mode: 'RadialNav_BFS' }
    const next = navReducer(state, { type: 'CYCLE_CCW' }, g3)
    expect(next.carouselOffset).toBe(2) // (0-1+3) % 3 = 2
  })

  it('CYCLE_CW wraps carousel offset in DFS mode', () => {
    const state: NavState = { ...initialNavState, focusedNodeId: 'a', carouselOffset: 1, mode: 'RadialNav_DFS' }
    const next = navReducer(state, { type: 'CYCLE_CW' }, graph)
    expect(next.carouselOffset).toBe(0) // same logic as BFS
  })
})
