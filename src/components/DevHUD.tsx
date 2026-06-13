import { useEffect, useRef, useState } from 'react'
import { useGesture } from '../context/GestureContext'
import type { GestureEvent, GestureEventType } from '../types'

const MAX_LOG = 12

const GESTURE_COLOR: Record<GestureEventType, string> = {
  aim:         'rgba(100,116,139,0.5)',
  confirm:     '#22c55e',
  back:        '#f97316',
  go_to_root:  '#ec4899',
  cycle_cw:    '#eab308',
  cycle_ccw:   '#eab308',
  toggle_mode: '#ef4444',
  open_panel:  '#60a5fa',
  close_panel: '#60a5fa',
}

interface LogEntry extends GestureEvent { id: number }
let entryId = 0

function relativeTime(ts: number, now: number): string {
  const ms = now - ts
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export default function DevHUD() {
  const { subscribe, trackedHandRef, gestureDebugRef } = useGesture()
  const [log, setLog] = useState<LogEntry[]>([])
  const [handLine, setHandLine] = useState('no hand')
  const [fsmLine, setFsmLine] = useState('')
  const subscribeRef = useRef(subscribe)
  subscribeRef.current = subscribe

  useEffect(() => {
    return subscribeRef.current(event => {
      if (event.type === 'aim') return
      setLog(prev => [{ ...event, id: ++entryId }, ...prev].slice(0, MAX_LOG))
    })
  }, [])

  // Poll hand + FSM state at ~10fps
  useEffect(() => {
    const id = setInterval(() => {
      const hand = trackedHandRef.current
      const dbg = gestureDebugRef.current
      if (!hand) {
        setHandLine('no hand')
        setFsmLine('')
        return
      }

      const deg = (r: number) => ((r * 180) / Math.PI).toFixed(0) + '°'
      setHandLine(
        `pinch ${hand.pinchDistance.toFixed(2)}  ` +
        `aim ${deg(hand.pointingAngle)}  ` +
        `palm ${hand.palmNormalSign > 0 ? '+' : '−'}  ` +
        `velX ${hand.wristVelocityX >= 0 ? '+' : ''}${hand.wristVelocityX.toFixed(4)}`
      )

      if (dbg) {
        const phaseColor = dbg.pinchPhase === 'idle' ? 'rgba(100,116,139,0.7)' : '#f97316'
        const peakStr = dbg.pinchPhase !== 'idle' ? `  peak ${dbg.pinchPeak.toFixed(2)}` : ''
        const poseStr = dbg.activePose ? `  pose:${dbg.activePose}` : ''
        setFsmLine(
          `<span style="color:${phaseColor}">${dbg.pinchPhase}</span>` +
          `${peakStr}${poseStr}`
        )
      }
    }, 100)
    return () => clearInterval(id)
  }, [trackedHandRef, gestureDebugRef])

  return (
    <div style={{
      position: 'absolute',
      top: 14,
      right: 14,
      width: 320,
      pointerEvents: 'none',
      fontFamily: 'monospace',
      fontSize: 11,
      zIndex: 100,
    }}>
      {/* Hand state + FSM readout */}
      <div style={{
        background: 'rgba(8,8,22,0.82)',
        border: '1px solid rgba(129,140,248,0.25)',
        borderRadius: 6,
        padding: '6px 10px',
        color: 'rgba(148,163,184,0.90)',
        marginBottom: 6,
        letterSpacing: '0.03em',
      }}>
        <div>
          <span style={{ color: 'rgba(129,140,248,0.70)', marginRight: 6 }}>DEV</span>
          {handLine}
        </div>
        {fsmLine && (
          <div
            style={{ marginTop: 3, color: 'rgba(148,163,184,0.70)' }}
            dangerouslySetInnerHTML={{ __html: fsmLine }}
          />
        )}
      </div>

      {/* Gesture event log */}
      <div style={{
        background: 'rgba(8,8,22,0.72)',
        border: '1px solid rgba(129,140,248,0.25)',
        borderRadius: 6,
        padding: '4px 0',
        overflow: 'hidden',
      }}>
        {log.length === 0 ? (
          <div style={{ padding: '4px 10px', color: 'rgba(100,116,139,0.7)' }}>
            waiting for gestures…
          </div>
        ) : (
          log.map((entry, i) => (
            <div
              key={entry.id}
              style={{
                padding: '3px 10px',
                display: 'flex',
                justifyContent: 'space-between',
                opacity: Math.max(0.3, 1 - i * 0.07),
              }}
            >
              <span style={{ color: i === 0 ? GESTURE_COLOR[entry.type] : 'rgba(148,163,184,0.75)' }}>
                {entry.type}
              </span>
              <span style={{ color: 'rgba(100,116,139,0.6)' }}>
                {relativeTime(entry.timestamp, Date.now())}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
