import type { TrackedHand, GestureEvent, GestureEventType, GestureDebugState } from '../types'

// L-shape: thumb + index extended, middle/ring/pinky curled
// Exported so OverlayCanvas can use wristAngle * 2 as pointing angle when active
export function isLShapePose(hand: TrackedHand): boolean {
  const lm = hand.landmarks
  return lm.length >= 21
    && lm[4].y < lm[2].y   // thumb extended
    && lm[8].y < lm[6].y   // index extended
    && lm[12].y > lm[10].y // middle curled
    && lm[16].y > lm[14].y // ring curled
    && lm[20].y > lm[18].y // pinky curled
}

const PINCH_CLOSE = 0.15
const PINCH_OPEN = 0.20
const CONFIRM_WINDOW_MS = 300

const THUMBS_UP_HOLD_MS = 300
const THUMBS_DOWN_HOLD_MS = 300
const OPEN_PALM_HOLD_MS = 2000
const VICTORY_HOLD_MS = 400
const FIST_THUMB_LEFT_HOLD_MS = 300

// Pinch FSM:
//   idle     → (d < PINCH_CLOSE) → pinching
//   pinching → (d >= PINCH_OPEN within CONFIRM_WINDOW_MS) → fire confirm, idle
//   pinching → (CONFIRM_WINDOW_MS elapsed) → idle (no fire)

type PinchPhase = 'idle' | 'pinching'

export class GestureDetector {
  private pPhase: PinchPhase = 'idle'
  private pOnsetTime = 0
  private pPeakDistance = 0

  private holdTimers: Map<string, number> = new Map()
  private holdFired: Set<string> = new Set()

  private currentPoseName: string | null = null

  detect(hand: TrackedHand, now: number): GestureEvent[] {
    const events: GestureEvent[] = []
    events.push({ type: 'aim', timestamp: now })
    this.detectPinchGestures(hand, now, events)
    this.detectHolds(hand, now, events)
    return events
  }

  get debugState(): GestureDebugState {
    return {
      pinchPhase: this.pPhase,
      pinchPeak: this.pPeakDistance,
      activePose: this.currentPoseName,
    }
  }

  reset(): void {
    this.pPhase = 'idle'
    this.pOnsetTime = 0
    this.pPeakDistance = 0
    this.holdTimers.clear()
    this.holdFired.clear()
    this.currentPoseName = null
  }

  private fire(events: GestureEvent[], type: GestureEventType, now: number): void {
    events.push({ type, timestamp: now })
  }

  private detectPinchGestures(hand: TrackedHand, now: number, events: GestureEvent[]): void {
    const d = hand.pinchDistance
    if (this.pPhase === 'idle') {
      if (d < PINCH_CLOSE) {
        this.pPhase = 'pinching'
        this.pOnsetTime = now
        this.pPeakDistance = d
      }
    } else {
      this.pPeakDistance = Math.max(this.pPeakDistance, d)
      if (d >= PINCH_OPEN) {
        if (now - this.pOnsetTime <= CONFIRM_WINDOW_MS) {
          this.fire(events, 'confirm', now)
        }
        this.pPhase = 'idle'
        this.pPeakDistance = 0
      } else if (now - this.pOnsetTime > CONFIRM_WINDOW_MS) {
        this.pPhase = 'idle'
        this.pPeakDistance = 0
      }
    }
  }

  private checkHold(key: string, active: boolean, holdMs: number, now: number): boolean {
    if (!active) {
      this.holdTimers.delete(key)
      this.holdFired.delete(key)
      return false
    }
    if (this.holdFired.has(key)) return false
    if (!this.holdTimers.has(key)) {
      this.holdTimers.set(key, now)
      return false
    }
    if (now - this.holdTimers.get(key)! >= holdMs) {
      this.holdFired.add(key)
      return true
    }
    return false
  }

  private detectHolds(hand: TrackedHand, now: number, events: GestureEvent[]): void {
    if (hand.landmarks.length < 21) return

    const thumbsUp = this.isThumbsUpPose(hand)
    const thumbsDown = this.isThumbsDownPose(hand)
    const openPalm = this.isOpenPalmPose(hand)
    const victory = this.isVictoryPose(hand)
    const fistLeft = this.isFistThumbLeftPose(hand)

    this.currentPoseName = thumbsUp ? 'thumbs_up'
      : thumbsDown ? 'thumbs_down'
      : openPalm ? 'open_palm'
      : victory ? 'victory'
      : fistLeft ? 'fist_left'
      : this.isLShapePose(hand) ? 'l_shape'
      : null

    if (this.checkHold('thumbs_up', thumbsUp, THUMBS_UP_HOLD_MS, now)) {
      this.fire(events, 'open_panel', now)
    }
    if (this.checkHold('thumbs_down', thumbsDown, THUMBS_DOWN_HOLD_MS, now)) {
      this.fire(events, 'close_panel', now)
    }
    if (this.checkHold('open_palm', openPalm, OPEN_PALM_HOLD_MS, now)) {
      this.fire(events, 'toggle_mode', now)
    }
    if (this.checkHold('victory', victory, VICTORY_HOLD_MS, now)) {
      this.fire(events, 'go_to_root', now)
    }
    if (this.checkHold('fist_left', fistLeft, FIST_THUMB_LEFT_HOLD_MS, now)) {
      this.fire(events, 'back', now)
    }
  }

  // "Extended" = tip.y < pip.y (tip higher on screen)
  // "Curled"   = tip.y > pip.y (tip lower on screen, y increases downward)

  private isThumbsUpPose(hand: TrackedHand): boolean {
    const lm = hand.landmarks
    return lm[4].y < lm[2].y     // thumb tip above IP joint
      && lm[8].y > lm[6].y       // index curled
      && lm[12].y > lm[10].y     // middle curled
      && lm[16].y > lm[14].y     // ring curled
      && lm[20].y > lm[18].y     // pinky curled
  }

  private isThumbsDownPose(hand: TrackedHand): boolean {
    const lm = hand.landmarks
    return lm[4].y > lm[2].y     // thumb tip below IP joint
      && lm[8].y > lm[6].y       // index curled
      && lm[12].y > lm[10].y     // middle curled
      && lm[16].y > lm[14].y     // ring curled
      && lm[20].y > lm[18].y     // pinky curled
      && hand.palmNormalSign === 1 // palm facing camera
  }

  private isOpenPalmPose(hand: TrackedHand): boolean {
    const lm = hand.landmarks
    return lm[4].y < lm[2].y     // thumb extended
      && lm[8].y < lm[6].y       // index extended
      && lm[12].y < lm[10].y     // middle extended
      && lm[16].y < lm[14].y     // ring extended
      && lm[20].y < lm[18].y     // pinky extended
      && hand.palmNormalSign === 1 // palm facing camera
  }

  private isVictoryPose(hand: TrackedHand): boolean {
    const lm = hand.landmarks
    return lm[8].y < lm[6].y     // index extended
      && lm[12].y < lm[10].y     // middle extended
      && lm[16].y > lm[14].y     // ring curled
      && lm[20].y > lm[18].y     // pinky curled
      && lm[4].y > lm[3].y       // thumb curled (tip below IP joint)
  }

  private isLShapePose(hand: TrackedHand): boolean {
    return isLShapePose(hand)
  }

  private isFistThumbLeftPose(hand: TrackedHand): boolean {
    const lm = hand.landmarks
    return lm[8].y > lm[6].y     // index curled
      && lm[12].y > lm[10].y     // middle curled
      && lm[16].y > lm[14].y     // ring curled
      && lm[20].y > lm[18].y     // pinky curled
      && lm[4].x > lm[0].x       // thumb to screen-left (mirrored: higher x = left on screen)
  }
}
