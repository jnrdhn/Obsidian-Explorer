import type { NavState, VaultGraph, RadialLayout, LayoutNode } from '../types'

const R1 = 180
const MAX_VISIBLE = 7
const CENTER_RADIUS = 16
const RING_RADIUS = 8
const RING2_RADIUS = 5
const PADDING = 20

// DFS branch: radii from highlighted ring1 node, by BFS depth
const BRANCH_RADII = [0, 90, 165, 225]
const BRANCH_MAX_DEPTH = 3
const BRANCH_MAX_TOTAL = 24
// Total fan angle (radians) of the outward cone — ±90° = π total
const BRANCH_FAN = Math.PI

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

function makeNode(
  nodeId: string,
  x: number,
  y: number,
  radius: number,
  label: string,
  highlighted: boolean,
  faded: boolean,
  isActiveBranch: boolean,
  canvasW: number,
  canvasH: number,
): LayoutNode {
  return {
    nodeId,
    x: clamp(x, PADDING + radius, canvasW - PADDING - radius),
    y: clamp(y, PADDING + radius, canvasH - PADDING - radius),
    radius,
    label,
    highlighted,
    faded,
    isActiveBranch,
    parentId: null,
  }
}

function nodeLabel(nodeId: string, graph: VaultGraph): string {
  return graph.nodes.get(nodeId)?.title ?? nodeId
}

// ringRotation: accumulated wrist-rotation angle applied to the ring1 layout.
// When L-shape mode is active, the ring spins with the user's wrist rotation.
export function computeRadialLayout(
  navState: NavState,
  graph: VaultGraph,
  anchor: { x: number; y: number },
  canvasW: number,
  canvasH: number,
  pointingAngle: number,
  ringRotation = 0,
): RadialLayout {
  const { focusedNodeId, carouselOffset, mode } = navState
  const cx = clamp(anchor.x, PADDING + CENTER_RADIUS, canvasW - PADDING - CENTER_RADIUS)
  const cy = clamp(anchor.y, PADDING + CENTER_RADIUS, canvasH - PADDING - CENTER_RADIUS)

  const centerNode: LayoutNode = {
    nodeId: focusedNodeId,
    x: cx,
    y: cy,
    radius: CENTER_RADIUS,
    label: nodeLabel(focusedNodeId, graph),
    highlighted: false,
    faded: false,
    isActiveBranch: false,
    parentId: null,
  }

  // Ring 1 neighbors — rotated by ringRotation
  const allRing1 = [...(graph.adjacency.get(focusedNodeId) ?? [])].sort()
  const ring1Count = allRing1.length
  const visibleRing1 = ring1Count <= MAX_VISIBLE
    ? allRing1
    : allRing1.slice(carouselOffset, carouselOffset + MAX_VISIBLE)

  // Highlighted = node whose ring angle is closest to pointingAngle
  let highlightedId: string | null = null
  let minAngleDiff = Infinity

  const ring1Nodes: LayoutNode[] = visibleRing1.map((id, i) => {
    const angle = (2 * Math.PI * i) / visibleRing1.length - Math.PI / 2 + ringRotation
    const x = cx + R1 * Math.cos(angle)
    const y = cy + R1 * Math.sin(angle)
    const angleDiff = Math.abs(normalizeAngle(angle - pointingAngle))
    if (angleDiff < minAngleDiff) {
      minAngleDiff = angleDiff
      highlightedId = id
    }
    return makeNode(id, x, y, RING_RADIUS, nodeLabel(id, graph), false, false, false, canvasW, canvasH)
  })

  ring1Nodes.forEach(n => {
    n.highlighted = n.nodeId === highlightedId
    n.isActiveBranch = mode === 'RadialNav_DFS' && n.nodeId === highlightedId
  })

  if (ring1Count > MAX_VISIBLE) {
    ring1Nodes[0].faded = true
    ring1Nodes[ring1Nodes.length - 1].faded = true
  }

  const ring2Nodes: LayoutNode[] = []

  // DFS branch: fan layout pointing away from center
  const subRingNodes: LayoutNode[] = []
  if (mode === 'RadialNav_DFS' && highlightedId) {
    const highlightedNode = ring1Nodes.find(n => n.nodeId === highlightedId)
    if (highlightedNode) {
      buildBranch(
        highlightedId, highlightedNode, focusedNodeId,
        cx, cy, graph, canvasW, canvasH, subRingNodes,
      )
    }
  }

  return { anchor: { x: cx, y: cy }, centerNode, ring1: ring1Nodes, ring2: ring2Nodes, subRing: subRingNodes }
}

interface BranchEntry {
  nodeId: string
  parentId: string
  depth: number
  sectorStart: number  // angular sector owned by this entry (for child allocation)
  sectorEnd: number
}

// Fan layout: branch nodes spread in a cone facing away from the center.
// Each depth level fills a narrowing sector, allocated per-parent to avoid crossings.
function buildBranch(
  rootId: string,
  rootNode: LayoutNode,
  excludeId: string,
  centerX: number,
  centerY: number,
  graph: VaultGraph,
  canvasW: number,
  canvasH: number,
  out: LayoutNode[],
): void {
  // Outward direction: from center through the highlighted ring1 node
  const outAngle = Math.atan2(rootNode.y - centerY, rootNode.x - centerX)

  const visited = new Set<string>([excludeId, rootId])
  const entries: BranchEntry[] = []

  // Seed: direct neighbors of highlighted ring1 node
  const directNeighbors = [...(graph.adjacency.get(rootId) ?? [])]
    .filter(id => !visited.has(id))
    .sort()
  const N1 = directNeighbors.length

  directNeighbors.forEach((id, i) => {
    visited.add(id)
    const sectorWidth = N1 > 0 ? BRANCH_FAN / N1 : BRANCH_FAN
    entries.push({
      nodeId: id,
      parentId: rootId,
      depth: 1,
      sectorStart: outAngle - BRANCH_FAN / 2 + i * sectorWidth,
      sectorEnd: outAngle - BRANCH_FAN / 2 + (i + 1) * sectorWidth,
    })
  })

  // BFS expansion — each node subdivides its sector for its children
  let qi = 0
  while (qi < entries.length && entries.length < BRANCH_MAX_TOTAL) {
    const entry = entries[qi]
    if (entry.depth < BRANCH_MAX_DEPTH) {
      const children = [...(graph.adjacency.get(entry.nodeId) ?? [])]
        .filter(id => !visited.has(id))
        .sort()
      const Nc = children.length
      children.forEach((childId, j) => {
        if (entries.length >= BRANCH_MAX_TOTAL) return
        visited.add(childId)
        const parentWidth = entry.sectorEnd - entry.sectorStart
        const sectorWidth = Nc > 0 ? parentWidth / Nc : parentWidth
        entries.push({
          nodeId: childId,
          parentId: entry.nodeId,
          depth: entry.depth + 1,
          sectorStart: entry.sectorStart + j * sectorWidth,
          sectorEnd: entry.sectorStart + (j + 1) * sectorWidth,
        })
      })
    }
    qi++
  }

  // Place each node at the center of its sector at its depth radius
  for (const entry of entries) {
    const angle = (entry.sectorStart + entry.sectorEnd) / 2
    const r = BRANCH_RADII[entry.depth] ?? BRANCH_RADII[BRANCH_RADII.length - 1]
    const x = rootNode.x + r * Math.cos(angle)
    const y = rootNode.y + r * Math.sin(angle)
    const nodeRadius = entry.depth === 1 ? RING2_RADIUS : entry.depth === 2 ? 4 : 3
    const node = makeNode(
      entry.nodeId, x, y, nodeRadius,
      graph.nodes.get(entry.nodeId)?.title ?? entry.nodeId,
      false, false, false, canvasW, canvasH,
    )
    node.parentId = entry.parentId
    out.push(node)
  }
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}
