import { createContext, useContext, useEffect, useRef } from 'react'
import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { GestureEvent, TrackedHand, GestureDebugState } from '../types'
import { HandStateProcessor } from '../handtracking/handProcessor'
import { GestureDetector } from '../gestures/GestureDetector'
import { useHandLandmarker } from '../handtracking/useHandLandmarker'
import { useTrackingLoop } from '../handtracking/useTrackingLoop'

type GestureHandler = (event: GestureEvent) => void

interface GestureContextValue {
  subscribe: (handler: GestureHandler) => () => void
  trackedHandRef: React.MutableRefObject<TrackedHand | null>
  gestureDebugRef: React.MutableRefObject<GestureDebugState | null>
}

const GestureContext = createContext<GestureContextValue | null>(null)

export function useGesture(): GestureContextValue {
  const ctx = useContext(GestureContext)
  if (!ctx) throw new Error('useGesture must be used inside GestureProvider')
  return ctx
}

interface GestureProviderProps {
  children: React.ReactNode
  videoRef: React.RefObject<HTMLVideoElement | null>
  canvasSize: { width: number; height: number }
}

export function GestureProvider({ children, videoRef, canvasSize }: GestureProviderProps) {
  const { landmarker } = useHandLandmarker()
  const handlersRef = useRef<Set<GestureHandler>>(new Set())
  const trackedHandRef = useRef<TrackedHand | null>(null)
  const gestureDebugRef = useRef<GestureDebugState | null>(null)
  const processorRef = useRef(new HandStateProcessor())
  const detectorRef = useRef(new GestureDetector())
  const canvasSizeRef = useRef(canvasSize)
  canvasSizeRef.current = canvasSize

  const onFrame = (landmarks: NormalizedLandmark[][] | null, timestampMs: number) => {
    if (!landmarks || landmarks.length === 0) {
      if (trackedHandRef.current !== null) {
        trackedHandRef.current = null
        gestureDebugRef.current = null
        processorRef.current.reset()
        detectorRef.current.reset()
      }
      return
    }

    const { width, height } = canvasSizeRef.current
    const hand = processorRef.current.process(landmarks[0], width, height)
    trackedHandRef.current = hand

    const events = detectorRef.current.detect(hand, timestampMs)
    gestureDebugRef.current = detectorRef.current.debugState
    for (const event of events) {
      for (const handler of handlersRef.current) {
        handler(event)
      }
    }
  }

  useTrackingLoop(videoRef, landmarker, onFrame)

  const subscribe = (handler: GestureHandler): (() => void) => {
    handlersRef.current.add(handler)
    return () => handlersRef.current.delete(handler)
  }

  // Reset processor/detector when canvas size changes significantly
  useEffect(() => {
    processorRef.current.reset()
  }, [canvasSize.width, canvasSize.height])

  return (
    <GestureContext.Provider value={{ subscribe, trackedHandRef, gestureDebugRef }}>
      {children}
    </GestureContext.Provider>
  )
}
