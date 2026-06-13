import { useEffect, useRef, useState } from 'react'
import { useVault } from '../context/VaultContext'
import { useSettings } from '../context/SettingsContext'
import './Onboarding.css'

type Step = 0 | 1 | 2 | 3 | 4

const GESTURES = [
  {
    name: 'Aim',
    art: '  ☝  \n  |  \n  |  ',
    desc: 'Point with your index finger to aim at nodes in the radial graph. The highlighted node follows your finger direction.',
  },
  {
    name: 'Confirm / Drill',
    art: '  👌  \npinch\n  👌  ',
    desc: 'Pinch (touch index finger to thumb) then release to navigate into the highlighted node.',
  },
  {
    name: 'Back',
    art: '  ←  \nswipe\n     ',
    desc: 'Swipe your wrist to the left quickly to go back to the previous node.',
  },
  {
    name: 'Expand',
    art: '  👌→✋  \npinch→open\n         ',
    desc: 'Start pinched then spread your fingers wide to reveal the second ring of neighbors (BFS mode).',
  },
  {
    name: 'Collapse',
    art: '  ✋→👌  \nopen→pinch\n          ',
    desc: 'Start with open hand then pinch to hide the second ring.',
  },
  {
    name: 'Cycle',
    art: '  ↻  \nwrist\nroll  ',
    desc: 'Rotate your wrist clockwise or counterclockwise to cycle through the carousel when a hub node has many neighbors.',
  },
  {
    name: 'Toggle BFS ↔ DFS',
    art: '  👍  \nhold 1s\n       ',
    desc: 'Hold a thumbs-up pose for 1 second to switch between BFS (breadth-first, show rings) and DFS (depth-first, drill one branch) modes.',
  },
  {
    name: 'Open Content Panel',
    art: '  🤚→🖐  \nflip palm\n         ',
    desc: 'Flip your hand so the palm faces away from you to open the content panel and read the focused note.',
  },
  {
    name: 'Close Content Panel',
    art: '  🖐→🤚  \nflip back\n         ',
    desc: 'Flip your hand back so the palm faces you to close the content panel.',
  },
]

interface OnboardingProps {
  onDone: () => void
}

export default function Onboarding({ onDone }: OnboardingProps) {
  const { openVault, loadingState } = useVault()
  const { updateSettings } = useSettings()
  const [step, setStep] = useState<Step>(0)
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'granted' | 'denied'>('idle')
  const [gestureIndex, setGestureIndex] = useState(0)
  const [homeNotePath, setHomeNotePath] = useState('')
  const [useLatest, setUseLatest] = useState(true)
  const doneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Auto-advance to next step when vault opens
  useEffect(() => {
    if (loadingState === 'ready' && step === 0) setStep(1)
  }, [loadingState, step])

  // Auto-advance from Done step
  useEffect(() => {
    if (step === 4) {
      doneTimerRef.current = setTimeout(onDone, 2000)
    }
    return () => {
      if (doneTimerRef.current) clearTimeout(doneTimerRef.current)
    }
  }, [step, onDone])

  async function handleRequestCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      stream.getTracks().forEach(t => t.stop())
      setCameraStatus('granted')
    } catch {
      setCameraStatus('denied')
    }
  }

  function handleSaveHomeNote() {
    if (!useLatest && homeNotePath.trim()) {
      updateSettings({ homeNotePath: homeNotePath.trim() })
    }
    setStep(4)
  }

  return (
    <div className="onboarding-overlay">
      <div className="onboarding-card">
        {step === 0 && (
          <>
            <div>
              <div className="onboarding-title">ThoughtWalker</div>
              <div className="onboarding-subtitle" style={{ marginTop: 8 }}>
                Navigate your Obsidian vault with hand gestures. No mouse, no keyboard — just your hands and your thoughts.
              </div>
            </div>
            <div className="onboarding-subtitle">
              To begin, select your Obsidian vault folder. ThoughtWalker only reads your files and never modifies them.
            </div>
            <div className="onboarding-actions">
              <button
                className="btn-primary"
                onClick={openVault}
                disabled={loadingState === 'parsing' || loadingState === 'requesting_permission'}
              >
                {loadingState === 'parsing' ? 'Scanning vault…' : 'Open Vault'}
              </button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="onboarding-title">Camera Access</div>
            <div className="onboarding-subtitle">
              ThoughtWalker needs your camera to detect hand gestures. Your video never leaves your device.
            </div>
            <div className="onboarding-subtitle" style={{ fontStyle: 'italic' }}>
              Tip: A well-lit room with a plain background works best.
            </div>
            {cameraStatus === 'idle' && (
              <div className="onboarding-actions">
                <button className="btn-primary" onClick={handleRequestCamera}>
                  Allow Camera Access
                </button>
              </div>
            )}
            {cameraStatus === 'granted' && (
              <>
                <div className="onboarding-status success">✓ Camera access granted</div>
                <div className="onboarding-actions">
                  <button className="btn-primary" onClick={() => setStep(2)}>Next</button>
                </div>
              </>
            )}
            {cameraStatus === 'denied' && (
              <>
                <div className="onboarding-status error">
                  Camera access denied. Please allow camera in browser settings.
                </div>
                <div className="onboarding-actions">
                  <button className="btn-secondary" onClick={() => setStep(2)}>Skip for now</button>
                </div>
              </>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div className="onboarding-title">Gesture Tutorial</div>
            <div className="gesture-slide">
              <div className="gesture-name">{GESTURES[gestureIndex].name}</div>
              <div className="gesture-art">{GESTURES[gestureIndex].art}</div>
              <div className="gesture-description">{GESTURES[gestureIndex].desc}</div>
            </div>
            <div className="gesture-nav">
              <button
                className="btn-secondary"
                onClick={() => setGestureIndex(i => Math.max(0, i - 1))}
                disabled={gestureIndex === 0}
              >
                ← Prev
              </button>
              <span>{gestureIndex + 1} / {GESTURES.length}</span>
              {gestureIndex < GESTURES.length - 1 ? (
                <button className="btn-primary" onClick={() => setGestureIndex(i => i + 1)}>
                  Next →
                </button>
              ) : (
                <button className="btn-primary" onClick={() => setStep(3)}>
                  Done →
                </button>
              )}
            </div>
            <div className="onboarding-actions">
              <button className="btn-secondary" onClick={() => setStep(3)}>Skip tutorial</button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="onboarding-title">Home Note</div>
            <div className="onboarding-subtitle">
              Which note should ThoughtWalker start from each time?
            </div>
            <label className="home-note-option">
              <input
                type="radio"
                checked={useLatest}
                onChange={() => setUseLatest(true)}
              />
              Use most recently modified note
            </label>
            <label className="home-note-option">
              <input
                type="radio"
                checked={!useLatest}
                onChange={() => setUseLatest(false)}
              />
              Specify a note path:
            </label>
            {!useLatest && (
              <input
                className="home-note-input"
                type="text"
                placeholder="e.g. Home.md or Journal/Index.md"
                value={homeNotePath}
                onChange={e => setHomeNotePath(e.target.value)}
              />
            )}
            <div className="onboarding-actions">
              <button className="btn-primary" onClick={handleSaveHomeNote}>
                Continue
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div className="onboarding-title">You&apos;re ready!</div>
            <div className="onboarding-subtitle">
              ThoughtWalker is loading your vault. Point, pinch, and explore.
            </div>
            <div className="onboarding-actions">
              <button className="btn-primary" onClick={onDone}>
                Start now
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
