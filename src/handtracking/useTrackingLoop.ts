import { useEffect, useRef, useState } from 'react'
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'

export function useTrackingLoop(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  landmarker: HandLandmarker | null,
  onFrame: (landmarks: NormalizedLandmark[][] | null, timestampMs: number) => void,
): { isRunning: boolean } {
  const [isRunning, setIsRunning] = useState(false)
  const rafIdRef = useRef<number>(0)
  const onFrameRef = useRef(onFrame)
  onFrameRef.current = onFrame

  useEffect(() => {
    if (!landmarker) return

    let running = true
    setIsRunning(true)

    function loop() {
      if (!running) return
      const video = videoRef.current
      if (video && video.readyState >= 2) {
        const now = performance.now()
        const result = landmarker!.detectForVideo(video, now)
        onFrameRef.current(result.landmarks.length > 0 ? result.landmarks : null, now)
      }
      rafIdRef.current = requestAnimationFrame(loop)
    }

    rafIdRef.current = requestAnimationFrame(loop)

    return () => {
      running = false
      cancelAnimationFrame(rafIdRef.current)
      setIsRunning(false)
    }
  }, [landmarker, videoRef])

  return { isRunning }
}
