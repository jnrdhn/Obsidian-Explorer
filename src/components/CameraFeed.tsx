import { forwardRef, useEffect, useRef } from 'react'

interface CameraFeedProps {
  onStreamReady?: (video: HTMLVideoElement) => void
  onError?: (err: Error) => void
}

const CameraFeed = forwardRef<HTMLVideoElement, CameraFeedProps>(
  ({ onStreamReady, onError }, ref) => {
    const internalRef = useRef<HTMLVideoElement>(null)
    const videoRef = (ref as React.RefObject<HTMLVideoElement | null>) ?? internalRef
    const streamRef = useRef<MediaStream | null>(null)

    useEffect(() => {
      let cancelled = false
      ;(async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          })
          if (cancelled) {
            stream.getTracks().forEach(t => t.stop())
            return
          }
          streamRef.current = stream
          if (videoRef.current) {
            videoRef.current.srcObject = stream
            await videoRef.current.play()
            onStreamReady?.(videoRef.current)
          }
        } catch (err) {
          if (!cancelled) onError?.(err instanceof Error ? err : new Error(String(err)))
        }
      })()

      return () => {
        cancelled = true
        streamRef.current?.getTracks().forEach(t => t.stop())
        streamRef.current = null
      }
    }, [videoRef, onStreamReady, onError])

    return (
      <video
        ref={videoRef as React.RefObject<HTMLVideoElement>}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scaleX(-1)',
        }}
        playsInline
        muted
      />
    )
  },
)

CameraFeed.displayName = 'CameraFeed'
export default CameraFeed
