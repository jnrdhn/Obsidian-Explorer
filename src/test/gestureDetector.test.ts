import { describe, it, expect, beforeEach } from 'vitest'
import { GestureDetector, isLShapePose } from '../gestures/GestureDetector'
import type { TrackedHand } from '../types'

function makeHand(overrides: Partial<TrackedHand> = {}): TrackedHand {
  const defaultLm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  return {
    landmarks: defaultLm,
    smoothedAnchor: { x: 300, y: 300 },
    palmNormalSign: 1,
    wristAngle: 0,
    pointingAngle: 0,
    pinchDistance: 0.8,
    wristVelocityX: 0,
    ...overrides,
  }
}

// Pose landmark factories
function thumbsUpLm() {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  lm[2] = { x: 0.5, y: 0.7, z: 0 }; lm[4] = { x: 0.5, y: 0.3, z: 0 }  // thumb extended
  lm[6] = { x: 0.5, y: 0.4, z: 0 }; lm[8] = { x: 0.5, y: 0.6, z: 0 }  // index curled
  lm[10] = { x: 0.5, y: 0.4, z: 0 }; lm[12] = { x: 0.5, y: 0.6, z: 0 }
  lm[14] = { x: 0.5, y: 0.4, z: 0 }; lm[16] = { x: 0.5, y: 0.6, z: 0 }
  lm[18] = { x: 0.5, y: 0.4, z: 0 }; lm[20] = { x: 0.5, y: 0.6, z: 0 }
  return lm
}

function thumbsDownLm() {
  const lm = thumbsUpLm()
  lm[2] = { x: 0.5, y: 0.3, z: 0 }; lm[4] = { x: 0.5, y: 0.7, z: 0 }  // thumb downward
  return lm
}

function openPalmLm() {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  lm[2] = { x: 0.5, y: 0.7, z: 0 }; lm[4] = { x: 0.5, y: 0.2, z: 0 }  // thumb extended
  lm[6] = { x: 0.5, y: 0.6, z: 0 }; lm[8] = { x: 0.5, y: 0.2, z: 0 }  // index extended
  lm[10] = { x: 0.5, y: 0.6, z: 0 }; lm[12] = { x: 0.5, y: 0.2, z: 0 }
  lm[14] = { x: 0.5, y: 0.6, z: 0 }; lm[16] = { x: 0.5, y: 0.2, z: 0 }
  lm[18] = { x: 0.5, y: 0.6, z: 0 }; lm[20] = { x: 0.5, y: 0.2, z: 0 }
  return lm
}

function victoryLm() {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  lm[6] = { x: 0.5, y: 0.6, z: 0 }; lm[8] = { x: 0.5, y: 0.2, z: 0 }  // index extended
  lm[10] = { x: 0.5, y: 0.6, z: 0 }; lm[12] = { x: 0.5, y: 0.2, z: 0 } // middle extended
  lm[14] = { x: 0.5, y: 0.4, z: 0 }; lm[16] = { x: 0.5, y: 0.6, z: 0 } // ring curled
  lm[18] = { x: 0.5, y: 0.4, z: 0 }; lm[20] = { x: 0.5, y: 0.6, z: 0 } // pinky curled
  lm[3] = { x: 0.5, y: 0.4, z: 0 }; lm[4] = { x: 0.5, y: 0.6, z: 0 }  // thumb curled
  return lm
}

function lShapeLm() {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  lm[2] = { x: 0.5, y: 0.7, z: 0 }; lm[4] = { x: 0.5, y: 0.3, z: 0 }  // thumb extended
  lm[6] = { x: 0.5, y: 0.6, z: 0 }; lm[8] = { x: 0.5, y: 0.2, z: 0 }  // index extended
  lm[10] = { x: 0.5, y: 0.4, z: 0 }; lm[12] = { x: 0.5, y: 0.6, z: 0 } // middle curled
  lm[14] = { x: 0.5, y: 0.4, z: 0 }; lm[16] = { x: 0.5, y: 0.6, z: 0 } // ring curled
  lm[18] = { x: 0.5, y: 0.4, z: 0 }; lm[20] = { x: 0.5, y: 0.6, z: 0 } // pinky curled
  return lm
}

function fistThumbLeftLm() {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  lm[0] = { x: 0.3, y: 0.5, z: 0 }  // wrist
  lm[4] = { x: 0.6, y: 0.5, z: 0 }  // thumb tip to screen-left (lm[4].x > lm[0].x)
  lm[6] = { x: 0.5, y: 0.4, z: 0 }; lm[8] = { x: 0.5, y: 0.6, z: 0 }  // index curled
  lm[10] = { x: 0.5, y: 0.4, z: 0 }; lm[12] = { x: 0.5, y: 0.6, z: 0 }
  lm[14] = { x: 0.5, y: 0.4, z: 0 }; lm[16] = { x: 0.5, y: 0.6, z: 0 }
  lm[18] = { x: 0.5, y: 0.4, z: 0 }; lm[20] = { x: 0.5, y: 0.6, z: 0 }
  return lm
}

describe('GestureDetector', () => {
  let detector: GestureDetector

  beforeEach(() => {
    detector = new GestureDetector()
  })

  it('always emits aim event when hand is present', () => {
    const events = detector.detect(makeHand(), 1000)
    expect(events.some(e => e.type === 'aim')).toBe(true)
  })

  // ── Pinch FSM ────────────────────────────────────────────────────────────────

  it('confirm fires on pinch then release within window', () => {
    detector.detect(makeHand({ pinchDistance: 0.10 }), 1000)      // → pinching
    const events = detector.detect(makeHand({ pinchDistance: 0.25 }), 1200) // → confirm
    expect(events.some(e => e.type === 'confirm')).toBe(true)
  })

  it('confirm does NOT fire when still pinched (no release)', () => {
    detector.detect(makeHand({ pinchDistance: 0.10 }), 1000)
    const events = detector.detect(makeHand({ pinchDistance: 0.10 }), 1100)
    expect(events.some(e => e.type === 'confirm')).toBe(false)
  })

  it('confirm does NOT fire when release is after the 300ms window', () => {
    detector.detect(makeHand({ pinchDistance: 0.10 }), 1000)       // onset=1000
    const events = detector.detect(makeHand({ pinchDistance: 0.25 }), 1400) // 400ms → no confirm
    expect(events.some(e => e.type === 'confirm')).toBe(false)
  })

  // ── Hold gestures ────────────────────────────────────────────────────────────

  it('open_panel fires after 300ms thumbs-up hold', () => {
    const hand = makeHand({ landmarks: thumbsUpLm() })
    detector.detect(hand, 1000)
    expect(detector.detect(hand, 1200).some(e => e.type === 'open_panel')).toBe(false)
    expect(detector.detect(hand, 1350).some(e => e.type === 'open_panel')).toBe(true)
  })

  it('open_panel does NOT re-fire while still holding thumbs-up', () => {
    const hand = makeHand({ landmarks: thumbsUpLm() })
    detector.detect(hand, 1000)
    detector.detect(hand, 1350) // fires here
    const events = detector.detect(hand, 1500) // still holding
    expect(events.some(e => e.type === 'open_panel')).toBe(false)
  })

  it('close_panel fires after 300ms thumbs-down hold', () => {
    const hand = makeHand({ landmarks: thumbsDownLm(), palmNormalSign: 1 })
    detector.detect(hand, 1000)
    expect(detector.detect(hand, 1200).some(e => e.type === 'close_panel')).toBe(false)
    expect(detector.detect(hand, 1350).some(e => e.type === 'close_panel')).toBe(true)
  })

  it('toggle_mode fires after 2000ms open-palm hold', () => {
    const hand = makeHand({ landmarks: openPalmLm(), palmNormalSign: 1 })
    detector.detect(hand, 1000)
    expect(detector.detect(hand, 2500).some(e => e.type === 'toggle_mode')).toBe(false)
    expect(detector.detect(hand, 3100).some(e => e.type === 'toggle_mode')).toBe(true)
  })

  it('go_to_root fires after 400ms victory sign hold', () => {
    const hand = makeHand({ landmarks: victoryLm() })
    detector.detect(hand, 1000)
    expect(detector.detect(hand, 1200).some(e => e.type === 'go_to_root')).toBe(false)
    expect(detector.detect(hand, 1450).some(e => e.type === 'go_to_root')).toBe(true)
  })

  it('back fires after 300ms fist-thumb-left hold', () => {
    const hand = makeHand({ landmarks: fistThumbLeftLm() })
    detector.detect(hand, 1000)
    expect(detector.detect(hand, 1200).some(e => e.type === 'back')).toBe(false)
    expect(detector.detect(hand, 1350).some(e => e.type === 'back')).toBe(true)
  })

  it('hold resets when pose breaks and re-fires on next hold', () => {
    const thumbsUp = makeHand({ landmarks: thumbsUpLm() })
    const neutral = makeHand()
    detector.detect(thumbsUp, 1000)
    detector.detect(neutral, 1200) // breaks pose, resets timer
    detector.detect(thumbsUp, 1300) // starts hold again
    expect(detector.detect(thumbsUp, 1550).some(e => e.type === 'open_panel')).toBe(false) // only 250ms into new hold
    expect(detector.detect(thumbsUp, 1650).some(e => e.type === 'open_panel')).toBe(true)  // 350ms into new hold
  })

  // ── L-shape pose detection (used by OverlayCanvas for wrist-angle aiming) ─────

  it('isLShapePose returns true for thumb + index extended, rest curled', () => {
    expect(isLShapePose(makeHand({ landmarks: lShapeLm() }))).toBe(true)
  })

  it('isLShapePose returns false for open palm (all extended)', () => {
    expect(isLShapePose(makeHand({ landmarks: openPalmLm() }))).toBe(false)
  })
})
