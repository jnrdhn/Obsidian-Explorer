import type { LayoutNode, RadialLayout, InteractionMode, TrackedHand } from '../types'

// ── Tron color palette ────────────────────────────────────────────────────────
const TRON_CYAN          = '#00eeff'
const TRON_ORANGE        = '#ff8800'
const TRON_WHITE         = '#ffffff'
const TRON_DIM           = 'rgba(0,238,255,0.32)'

const COLOR_VIDEO_DIM    = 'rgba(0, 4, 16, 0.82)'
const COLOR_NODE_FILL    = 'rgba(0, 6, 20, 0.92)'
const COLOR_GRID         = 'rgba(0,238,255,0.045)'
const COLOR_SCANLINE     = 'rgba(0,0,0,0.05)'
const COLOR_LABEL        = 'rgba(190,245,255,0.85)'
const COLOR_LABEL_CENTER = TRON_WHITE
const COLOR_SKELETON     = 'rgba(0,238,255,0.70)'
const COLOR_BADGE_BG     = 'rgba(0, 6, 20, 0.90)'

// Edge animation
const EDGE_DASH_ON   = 6
const EDGE_DASH_GAP  = 12
const EDGE_PERIOD    = EDGE_DASH_ON + EDGE_DASH_GAP
const EDGE_SPEED     = 0.04

// Labels only appear on nodes large enough to avoid overlap
const LABEL_MIN_RADIUS  = 8

const LABEL_FONT        = '10px "JetBrains Mono", "Courier New", monospace'
const LABEL_CENTER_FONT = 'bold 11px "JetBrains Mono", "Courier New", monospace'
const BADGE_FONT        = '600 10px "JetBrains Mono", "Courier New", monospace'
const MAX_LABEL_LEN     = 18

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

// ── Background: dark overlay + Tron grid + scanlines ─────────────────────────
function drawTronGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const CELL = 38
  ctx.strokeStyle = COLOR_GRID
  ctx.lineWidth = 0.5
  ctx.setLineDash([])
  for (let x = 0; x < w; x += CELL) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
  }
  for (let y = 0; y < h; y += CELL) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
  }
}

export function drawVideoDim(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = COLOR_VIDEO_DIM
  ctx.fillRect(0, 0, w, h)
  drawTronGrid(ctx, w, h)
  ctx.fillStyle = COLOR_SCANLINE
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1)
  }
}

export function clearFrame(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
}

// ── Nodes ────────────────────────────────────────────────────────────────────
function nodeColor(node: LayoutNode, mode: InteractionMode, isCenter: boolean): string {
  if (isCenter) return TRON_WHITE
  if (node.isActiveBranch && mode === 'RadialNav_DFS') return TRON_ORANGE
  if (node.radius <= 6) return TRON_DIM
  return TRON_CYAN
}

function glowColor(color: string): string {
  if (color === TRON_WHITE)   return 'rgba(255,255,255,0.60)'
  if (color === TRON_ORANGE)  return 'rgba(255,136,0,0.65)'
  if (color === TRON_CYAN)    return 'rgba(0,238,255,0.65)'
  return 'rgba(0,238,255,0.25)'
}

export function drawNode(
  ctx: CanvasRenderingContext2D,
  node: LayoutNode,
  mode: InteractionMode,
  isCenter = false,
  timestamp = 0,
): void {
  const { x, y, radius, highlighted, faded } = node
  const prevAlpha = ctx.globalAlpha
  if (faded) ctx.globalAlpha = 0.18

  const scale = highlighted ? 1.30 : 1
  const r     = radius * scale
  const color = nodeColor(node, mode, isCenter)
  const glow  = glowColor(color)

  const wantsGlow = highlighted || isCenter || (node.isActiveBranch && mode === 'RadialNav_DFS')
  if (wantsGlow && !faded) {
    ctx.shadowColor = glow
    ctx.shadowBlur  = highlighted ? 28 : isCenter ? 22 : 16
  }

  if (isCenter) {
    // Hollow reticle
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fillStyle = COLOR_NODE_FILL
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.strokeStyle = TRON_WHITE
    ctx.lineWidth = 2
    ctx.stroke()
  } else {
    // Solid neon dot
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }

  ctx.shadowBlur = 0

  // Center: crosshair ticks + pulsing outer ring
  if (isCenter) {
    const tickStart = r + 4
    const tickLen   = 7
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth   = 1
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i
      ctx.beginPath()
      ctx.moveTo(x + tickStart * Math.cos(a), y + tickStart * Math.sin(a))
      ctx.lineTo(x + (tickStart + tickLen) * Math.cos(a), y + (tickStart + tickLen) * Math.sin(a))
      ctx.stroke()
    }
    const pulseR = r + 9 + Math.sin(timestamp / 1100) * 4
    ctx.beginPath()
    ctx.arc(x, y, pulseR, 0, 2 * Math.PI)
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // Highlighted ring1: outer ring
  if (highlighted && !isCenter) {
    ctx.beginPath()
    ctx.arc(x, y, r + 5, 0, 2 * Math.PI)
    ctx.strokeStyle = color === TRON_ORANGE
      ? 'rgba(255,136,0,0.45)'
      : 'rgba(0,238,255,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  ctx.globalAlpha = prevAlpha

  // Labels: only center and ring1-sized nodes (suppresses child/branch overlap)
  if (!faded && (isCenter || radius >= LABEL_MIN_RADIUS)) {
    const font  = isCenter ? LABEL_CENTER_FONT : LABEL_FONT
    const col   = isCenter
      ? COLOR_LABEL_CENTER
      : highlighted ? TRON_CYAN : COLOR_LABEL
    ctx.font = font
    if (highlighted || isCenter) {
      ctx.shadowColor = isCenter ? 'rgba(255,255,255,0.40)' : 'rgba(0,238,255,0.50)'
      ctx.shadowBlur  = 6
    }
    ctx.fillStyle    = col
    ctx.textAlign    = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(truncate(node.label, MAX_LABEL_LEN), x, y + r + 5)
    ctx.shadowBlur = 0
  }
}

// ── Edges ────────────────────────────────────────────────────────────────────
function drawFlowEdge(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number,
  x1: number, y1: number,
  timestamp: number,
  colorBase: string,
  colorDash: string,
  glowShadow: string,
): void {
  const offset = -(timestamp * EDGE_SPEED) % EDGE_PERIOD

  // Ghost base line
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.setLineDash([])
  ctx.strokeStyle = colorBase
  ctx.lineWidth = 1
  ctx.stroke()

  // Flowing neon dashes with glow
  ctx.shadowColor = glowShadow
  ctx.shadowBlur  = 8
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.setLineDash([EDGE_DASH_ON, EDGE_DASH_GAP])
  ctx.lineDashOffset = offset
  ctx.strokeStyle = colorDash
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.shadowBlur = 0
  ctx.setLineDash([])
}

export function drawEdges(
  ctx: CanvasRenderingContext2D,
  layout: RadialLayout,
  timestamp: number,
): void {
  const { x: cx, y: cy } = layout.anchor

  for (const node of layout.ring1) {
    if (node.faded) continue
    drawFlowEdge(
      ctx, cx, cy, node.x, node.y, timestamp,
      'rgba(0,238,255,0.10)',
      'rgba(0,238,255,0.80)',
      'rgba(0,238,255,0.85)',
    )
  }

  const nodePos = new Map<string, { x: number; y: number }>()
  for (const n of layout.ring1)   nodePos.set(n.nodeId, { x: n.x, y: n.y })
  for (const n of layout.subRing) nodePos.set(n.nodeId, { x: n.x, y: n.y })

  for (const node of layout.subRing) {
    const parent = node.parentId ? nodePos.get(node.parentId) : undefined
    if (!parent) continue
    drawFlowEdge(
      ctx, parent.x, parent.y, node.x, node.y, timestamp,
      'rgba(255,136,0,0.10)',
      'rgba(255,136,0,0.75)',
      'rgba(255,136,0,0.80)',
    )
  }

  for (const node of layout.ring2) {
    let closest = layout.ring1[0]
    let minDist = Infinity
    for (const r1 of layout.ring1) {
      const d = (r1.x - node.x) ** 2 + (r1.y - node.y) ** 2
      if (d < minDist) { minDist = d; closest = r1 }
    }
    if (!closest) continue
    drawFlowEdge(
      ctx, closest.x, closest.y, node.x, node.y, timestamp,
      'rgba(0,238,255,0.06)',
      'rgba(0,238,255,0.40)',
      'rgba(0,238,255,0.45)',
    )
  }
}

// ── Aim line ─────────────────────────────────────────────────────────────────
export function drawAimLine(
  ctx: CanvasRenderingContext2D,
  anchor: { x: number; y: number },
  angle: number,
): void {
  const len = 110
  const tx = anchor.x + len * Math.cos(angle)
  const ty = anchor.y + len * Math.sin(angle)

  ctx.shadowColor = 'rgba(0,238,255,0.75)'
  ctx.shadowBlur  = 12
  const grad = ctx.createLinearGradient(anchor.x, anchor.y, tx, ty)
  grad.addColorStop(0, TRON_CYAN)
  grad.addColorStop(1, 'rgba(0,238,255,0)')
  ctx.beginPath()
  ctx.moveTo(anchor.x, anchor.y)
  ctx.lineTo(tx, ty)
  ctx.strokeStyle = grad
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.shadowBlur = 0
}

// ── Hand skeleton ────────────────────────────────────────────────────────────
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
]

export function drawLandmarkSkeleton(
  ctx: CanvasRenderingContext2D,
  hand: TrackedHand,
  w: number,
  h: number,
): void {
  const lm = hand.landmarks
  ctx.shadowColor = 'rgba(0,238,255,0.60)'
  ctx.shadowBlur  = 5
  ctx.strokeStyle = COLOR_SKELETON
  ctx.lineWidth = 1.5
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.beginPath()
    ctx.moveTo((1 - lm[a].x) * w, lm[a].y * h)
    ctx.lineTo((1 - lm[b].x) * w, lm[b].y * h)
    ctx.stroke()
  }
  ctx.fillStyle = TRON_CYAN
  for (const p of lm) {
    ctx.beginPath()
    ctx.arc((1 - p.x) * w, p.y * h, 2.5, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.shadowBlur = 0
}

// ── Mode badge ───────────────────────────────────────────────────────────────
export function drawModeBadge(
  ctx: CanvasRenderingContext2D,
  mode: InteractionMode,
  historyDepth: number,
): void {
  const modeLabel = mode === 'RadialNav_BFS' ? 'BFS' : mode === 'RadialNav_DFS' ? 'DFS' : 'VIEW'
  const text = `${modeLabel}  ·  depth ${historyDepth}`
  ctx.font = BADGE_FONT
  const metrics = ctx.measureText(text)
  const pad = 10
  const bw = metrics.width + pad * 2
  const bh = 24
  const bx = 14
  const by = 14

  ctx.fillStyle = COLOR_BADGE_BG
  ctx.beginPath()
  ctx.roundRect(bx, by, bw, bh, 3)
  ctx.fill()

  ctx.shadowColor = 'rgba(0,238,255,0.55)'
  ctx.shadowBlur  = 7
  ctx.strokeStyle = TRON_CYAN
  ctx.lineWidth   = 1
  ctx.beginPath()
  ctx.roundRect(bx, by, bw, bh, 3)
  ctx.stroke()
  ctx.shadowBlur = 0

  ctx.fillStyle    = TRON_CYAN
  ctx.textAlign    = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, bx + pad, by + bh / 2)
}

// ── Carousel overflow hints ──────────────────────────────────────────────────
export function drawCarouselHints(ctx: CanvasRenderingContext2D, layout: RadialLayout): void {
  if (layout.ring1.filter(n => n.faded).length === 0) return

  ctx.shadowColor = 'rgba(0,238,255,0.55)'
  ctx.shadowBlur  = 6
  ctx.strokeStyle = 'rgba(0,238,255,0.55)'
  ctx.lineWidth   = 2
  const { x: cx, y: cy } = layout.anchor
  const mid = -Math.PI / 2
  ctx.beginPath()
  ctx.arc(cx, cy, 188, mid - 0.45, mid - 0.15)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 188, mid + 0.15, mid + 0.45)
  ctx.stroke()
  ctx.shadowBlur = 0
}

// ── Full frame ───────────────────────────────────────────────────────────────
export function drawFullLayout(
  ctx: CanvasRenderingContext2D,
  layout: RadialLayout,
  mode: InteractionMode,
  hand: TrackedHand | null,
  showSkeleton: boolean,
  historyDepth: number,
  timestamp: number,
): void {
  drawVideoDim(ctx, ctx.canvas.width, ctx.canvas.height)

  drawEdges(ctx, layout, timestamp)

  for (const node of layout.ring2)   drawNode(ctx, node, mode)
  for (const node of layout.subRing) drawNode(ctx, node, mode)
  for (const node of layout.ring1)   drawNode(ctx, node, mode)
  drawNode(ctx, layout.centerNode, mode, true, timestamp)

  if (hand) {
    drawAimLine(ctx, layout.anchor, hand.pointingAngle)
    if (showSkeleton) {
      const { width: w, height: h } = ctx.canvas
      drawLandmarkSkeleton(ctx, hand, w, h)
    }
  }

  drawCarouselHints(ctx, layout)
  drawModeBadge(ctx, mode, historyDepth)
}
