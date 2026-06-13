// ── Vault domain ──────────────────────────────────────────────────────────────

export interface VaultNode {
  id: string           // normalized vault-relative path (lowercase, forward slashes)
  title: string
  path: string         // original vault-relative path
  tags: string[]
  preview: string      // first ~150 chars of body, markdown stripped
  content?: string     // lazy-loaded on focus
}

export interface VaultGraph {
  nodes: Map<string, VaultNode>
  adjacency: Map<string, Set<string>>  // undirected edges
}

export interface AppSettings {
  homeNotePath: string | null
  defaultMode: 'BFS' | 'DFS'
  devMode: boolean
}

// ── Interaction state machine ──────────────────────────────────────────────────

export type InteractionMode = 'RadialNav_BFS' | 'RadialNav_DFS' | 'ContentPanel'

export interface HistoryEntry {
  nodeId: string
  carouselOffset: number
}

export interface NavState {
  mode: InteractionMode
  focusedNodeId: string
  historyStack: HistoryEntry[]
  carouselOffset: number        // index of first visible carousel item
  contentPanelOpen: boolean
}

// ── Hand tracking ──────────────────────────────────────────────────────────────

export interface LandmarkPoint {
  x: number
  y: number
  z: number
}

export type HandLandmarks = LandmarkPoint[]  // length 21

export interface TrackedHand {
  landmarks: HandLandmarks
  smoothedAnchor: { x: number; y: number }  // EMA-smoothed palm centroid in pixels
  palmNormalSign: number                      // +1 = palm-facing, -1 = back-facing
  wristAngle: number                          // angle of lm[0]→lm[9] vector in radians
  pointingAngle: number                       // angle of lm[5]→lm[8] vector in radians
  pinchDistance: number                       // normalized dist(lm[4],lm[8]) / handSize, [0,1]
  wristVelocityX: number                      // smoothed horizontal velocity in pixels/frame
}

// ── Gesture events ──────────────────────────────────────────────────────────────

export type GestureEventType =
  | 'aim'
  | 'confirm'
  | 'back'
  | 'go_to_root'
  | 'cycle_cw'
  | 'cycle_ccw'
  | 'toggle_mode'
  | 'open_panel'
  | 'close_panel'

export interface GestureEvent {
  type: GestureEventType
  timestamp: number
}

export interface GestureDebugState {
  pinchPhase: 'idle' | 'pinching'
  pinchPeak: number
  activePose: string | null
}

// ── Canvas layout ──────────────────────────────────────────────────────────────

export interface LayoutNode {
  nodeId: string
  x: number
  y: number
  radius: number
  label: string
  highlighted: boolean
  faded: boolean          // outside visible carousel window
  isActiveBranch: boolean // DFS: this is the active branch node
  parentId: string | null // DFS branch nodes: BFS parent nodeId for edge drawing
}

export interface RadialLayout {
  anchor: { x: number; y: number }
  centerNode: LayoutNode
  ring1: LayoutNode[]
  ring2: LayoutNode[]     // always empty (kept for renderer compatibility)
  subRing: LayoutNode[]   // DFS: neighbors of the highlighted ring1 node
}

// ── Nav reducer actions ─────────────────────────────────────────────────────────

export type NavAction =
  | { type: 'AIM'; pointingAngle: number }
  | { type: 'CONFIRM'; highlightedNodeId: string }
  | { type: 'BACK' }
  | { type: 'CYCLE_CW'; ring1Count: number }
  | { type: 'CYCLE_CCW'; ring1Count: number }
  | { type: 'TOGGLE_MODE' }
  | { type: 'OPEN_PANEL' }
  | { type: 'CLOSE_PANEL' }
  | { type: 'SET_FOCUS'; nodeId: string }
