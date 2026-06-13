import { useEffect, useRef } from 'react'
import type { NavState, VaultGraph } from '../types'
import { useGesture } from '../context/GestureContext'
import { useNav } from '../context/NavContext'
import { computeRadialLayout } from '../canvas/layoutCalculator'
import { clearFrame, drawFullLayout } from '../canvas/renderer'

// Ring spin: tilt from vertical (pointing straight up = no spin)
const SPIN_SPEED_SCALE = 0.07   // radians/frame per radian of tilt
const SPIN_ACCEL       = 0.15   // EMA alpha — controls acceleration and coast-down
const SPIN_DEAD_ZONE   = 0.12   // radians; tilt below this = target velocity zero

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}

interface OverlayCanvasProps {
  navState: NavState
  graph: VaultGraph
  devMode: boolean
  containerRef: React.RefObject<HTMLDivElement | null>
}

export default function OverlayCanvas({
  navState,
  graph,
  devMode,
  containerRef,
}: OverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { trackedHandRef } = useGesture()
  const { highlightedNodeIdRef } = useNav()

  // Ring rotation state — lives in rAF loop, never touches React state
  const ringRotationRef = useRef(0)
  const ringVelocityRef = useRef(0)
  const prevFocusedIdRef = useRef<string>('')

  // Keep a stable ref for navState/graph/devMode to avoid rAF closure staling
  const stateRef = useRef({ navState, graph, devMode })
  stateRef.current = { navState, graph, devMode }

  // Sync canvas dimensions to container via ResizeObserver
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      const canvas = canvasRef.current
      if (!canvas || !entry) return
      canvas.width = Math.round(entry.contentRect.width)
      canvas.height = Math.round(entry.contentRect.height)
    })
    observer.observe(container)
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = container.clientWidth
      canvas.height = container.clientHeight
    }
    return () => observer.disconnect()
  }, [containerRef])

  // rAF render loop — reads from refs, NO React state changes
  useEffect(() => {
    let rafId: number
    function render(timestamp: number) {
      const canvas = canvasRef.current
      if (!canvas) { rafId = requestAnimationFrame(render); return }
      const ctx = canvas.getContext('2d')
      if (!ctx) { rafId = requestAnimationFrame(render); return }
      const { navState: ns, graph: g, devMode: showSkel } = stateRef.current
      const hand = trackedHandRef.current
      const w = canvas.width
      const h = canvas.height

      clearFrame(ctx, w, h)

      if (!ns.focusedNodeId || !g.nodes.has(ns.focusedNodeId)) {
        rafId = requestAnimationFrame(render)
        return
      }

      // Reset ring rotation whenever the center node changes
      if (ns.focusedNodeId !== prevFocusedIdRef.current) {
        ringRotationRef.current = 0
        ringVelocityRef.current = 0
        prevFocusedIdRef.current = ns.focusedNodeId
      }

      const anchor = hand ? hand.smoothedAnchor : { x: w / 2, y: h / 2 }
      const pointingAngle = hand ? hand.pointingAngle : 0

      // Velocity-based ring spin: tilt from vertical drives continuous rotation
      // Straight up (pointingAngle = -π/2) → tilt = 0 → ring coasts to a stop
      // No hand → tilt = 0 so ring coasts to a stop rather than spinning freely
      const tilt = hand ? normalizeAngle(pointingAngle + Math.PI / 2) : 0
      const targetVelocity = Math.abs(tilt) > SPIN_DEAD_ZONE ? tilt * SPIN_SPEED_SCALE : 0
      ringVelocityRef.current = ringVelocityRef.current * (1 - SPIN_ACCEL) + targetVelocity * SPIN_ACCEL
      ringRotationRef.current += ringVelocityRef.current

      const layout = computeRadialLayout(ns, g, anchor, w, h, pointingAngle, ringRotationRef.current)
      highlightedNodeIdRef.current = layout.ring1.find(n => n.highlighted)?.nodeId ?? null
      drawFullLayout(ctx, layout, ns.mode, hand, showSkel, ns.historyStack.length, timestamp)

      rafId = requestAnimationFrame(render)
    }
    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [trackedHandRef, highlightedNodeIdRef])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        pointerEvents: 'none',
        width: '100%',
        height: '100%',
      }}
    />
  )
}
