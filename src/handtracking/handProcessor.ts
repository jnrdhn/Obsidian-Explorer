import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { TrackedHand } from '../types'

const ANCHOR_ALPHA = 0.3   // EMA alpha for palm anchor smoothing
const ANGLE_ALPHA = 0.5    // EMA alpha for angle smoothing
const VEL_ALPHA = 0.4      // EMA alpha for velocity smoothing

function dist(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

function ema(prev: number, curr: number, alpha: number): number {
  return alpha * curr + (1 - alpha) * prev
}

export class HandStateProcessor {
  private smoothedAnchorX = 0.5
  private smoothedAnchorY = 0.5
  private smoothedWristAngle = 0
  private smoothedPointingAngle = 0
  private smoothedVelocityX = 0
  private prevAnchorX = 0.5
  private initialized = false

  process(lm: NormalizedLandmark[], canvasW: number, canvasH: number): TrackedHand {
    // Palm centroid: average of wrist(0), index MCP(5), middle MCP(9), ring MCP(13), pinky MCP(17)
    const cx = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5
    const cy = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5

    if (!this.initialized) {
      this.smoothedAnchorX = cx
      this.smoothedAnchorY = cy
      this.prevAnchorX = cx
      this.initialized = true
    }

    const newAnchorX = ema(this.smoothedAnchorX, cx, ANCHOR_ALPHA)
    const newAnchorY = ema(this.smoothedAnchorY, cy, ANCHOR_ALPHA)
    const rawVelX = newAnchorX - this.prevAnchorX
    this.smoothedVelocityX = ema(this.smoothedVelocityX, rawVelX, VEL_ALPHA)
    this.prevAnchorX = newAnchorX
    this.smoothedAnchorX = newAnchorX
    this.smoothedAnchorY = newAnchorY

    // Hand size: dist from wrist(0) to middle MCP(9)
    const handSize = dist(lm[0], lm[9])
    const rawPinch = handSize > 0 ? Math.min(dist(lm[4], lm[8]) / handSize, 1) : 1

    // Pointing angle: negate x component to match CSS-mirrored video display
    const rawPointing = Math.atan2(lm[8].y - lm[5].y, -(lm[8].x - lm[5].x))
    this.smoothedPointingAngle = ema(this.smoothedPointingAngle, rawPointing, ANGLE_ALPHA)

    // Wrist angle: negate x component to match CSS-mirrored video display
    const rawWrist = Math.atan2(lm[9].y - lm[0].y, -(lm[9].x - lm[0].x))
    this.smoothedWristAngle = ema(this.smoothedWristAngle, rawWrist, ANGLE_ALPHA)

    // Palm normal sign: negate crossZ because mirroring flips the x-axis direction
    const ax = lm[5].x - lm[0].x
    const ay = lm[5].y - lm[0].y
    const bx = lm[17].x - lm[0].x
    const by = lm[17].y - lm[0].y
    const crossZ = ax * by - ay * bx
    const palmNormalSign = crossZ >= 0 ? -1 : 1

    return {
      landmarks: lm.map(p => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
      smoothedAnchor: {
        x: (1 - this.smoothedAnchorX) * canvasW,
        y: this.smoothedAnchorY * canvasH,
      },
      palmNormalSign,
      wristAngle: this.smoothedWristAngle,
      pointingAngle: this.smoothedPointingAngle,
      pinchDistance: rawPinch,
      wristVelocityX: this.smoothedVelocityX,
    }
  }

  reset(): void {
    this.initialized = false
    this.smoothedVelocityX = 0
  }
}
