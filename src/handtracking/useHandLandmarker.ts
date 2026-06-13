import { useEffect, useRef, useState } from 'react'
import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { createHandLandmarker } from './mediapipe'

export function useHandLandmarker(): {
  landmarker: HandLandmarker | null
  isReady: boolean
  error: Error | null
} {
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const lm = await createHandLandmarker()
        if (cancelled) {
          lm.close()
          return
        }
        landmarkerRef.current = lm
        setIsReady(true)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err : new Error(String(err)))
      }
    })()

    return () => {
      cancelled = true
      landmarkerRef.current?.close()
      landmarkerRef.current = null
      setIsReady(false)
    }
  }, [])

  return { landmarker: landmarkerRef.current, isReady, error }
}
