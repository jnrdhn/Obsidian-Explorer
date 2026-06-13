import './GestureGuide.css'

interface GestureGuideProps {
  onClose: () => void
}

const NAVIGATION_GESTURES = [
  {
    icon: '☝️',
    name: 'Aim',
    trigger: 'Continuous',
    desc: 'Point with your index finger. The highlighted ring node follows the direction your finger points from your palm.',
  },
  {
    icon: '🤌',
    name: 'Confirm / Drill in',
    trigger: 'Pinch → release < 300ms',
    desc: 'Touch your index fingertip to your thumb, then release quickly. Navigates into the highlighted node and pushes history.',
  },
  {
    icon: '🤟',
    name: 'Cycle neighbors',
    trigger: 'L-shape + rotate wrist > 22°',
    desc: 'Hold index and thumb extended (L-shape), rest curled. Rotate your wrist clockwise or counterclockwise to cycle through neighbors. Starting position is pointing up.',
  },
  {
    icon: '👈',
    name: 'Back',
    trigger: 'Fist + thumb left — hold 300ms',
    desc: 'Make a fist with thumb pointing to the left. Hold for 300ms to return to the previous node in your history.',
  },
  {
    icon: '✌️',
    name: 'Go to root',
    trigger: 'Victory sign — hold 400ms',
    desc: 'Hold index and middle fingers extended (V/peace sign) for 400ms. Jumps back to the vault home note and clears history.',
  },
]

const MODE_GESTURES = [
  {
    icon: '🖐️',
    name: 'Toggle BFS ↔ DFS',
    trigger: 'Open palm — hold 2 seconds',
    desc: 'Hold all five fingers extended with palm facing camera for 2 seconds. Switches between BFS (wide view) and DFS (branch preview) mode.',
  },
]

const PANEL_GESTURES = [
  {
    icon: '👍',
    name: 'Open Content Panel',
    trigger: 'Thumbs-up — hold 300ms',
    desc: 'Hold a thumbs-up (thumb extended, all other fingers curled) for 300ms to open the reading panel. Panel always shows the current center note.',
  },
  {
    icon: '👎',
    name: 'Close Content Panel',
    trigger: 'Thumbs-down — hold 300ms',
    desc: 'Hold a thumbs-down (thumb pointing downward, all other fingers curled, palm forward) for 300ms to close the panel.',
  },
]

function GestureCard({
  icon,
  name,
  trigger,
  desc,
}: {
  icon: string
  name: string
  trigger: string
  desc: string
}) {
  return (
    <div className="gesture-card">
      <div className="gesture-card-icon">{icon}</div>
      <div className="gesture-card-name">{name}</div>
      <div className="gesture-card-trigger">{trigger}</div>
      <div className="gesture-card-desc">{desc}</div>
    </div>
  )
}

export default function GestureGuide({ onClose }: GestureGuideProps) {
  return (
    <div
      className="gesture-guide-overlay"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="gesture-guide-panel">
        <div className="gesture-guide-header">
          <div className="gesture-guide-title">Gesture Guide</div>
          <button className="gesture-guide-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="gesture-guide-body">

          {/* Navigation modes */}
          <div>
            <div className="gesture-section-title">Traversal Modes</div>
            <div className="mode-grid">
              <div className="mode-card">
                <div className="mode-card-name bfs">BFS — Breadth First</div>
                <div className="mode-card-desc">
                  Shows all direct neighbors in a ring around the focused note. Use the L-shape rotation to carousel through them. Best for a wide overview of connections.
                </div>
              </div>
              <div className="mode-card">
                <div className="mode-card-name dfs">DFS — Depth First</div>
                <div className="mode-card-desc">
                  Shows direct neighbors plus a live branch preview: aim at any ring node to see its sub-neighbors appear around it. Best for following a single thread of thought deeply.
                </div>
              </div>
            </div>
          </div>

          {/* Navigation gestures */}
          <div>
            <div className="gesture-section-title">Navigate</div>
            <div className="gesture-grid">
              {NAVIGATION_GESTURES.map(g => (
                <GestureCard key={g.name} {...g} />
              ))}
            </div>
          </div>

          {/* Mode toggle */}
          <div>
            <div className="gesture-section-title">Switch Mode</div>
            <div className="gesture-grid">
              {MODE_GESTURES.map(g => (
                <GestureCard key={g.name} {...g} />
              ))}
            </div>
          </div>

          {/* Panel gestures */}
          <div>
            <div className="gesture-section-title">Content Panel</div>
            <div className="gesture-grid">
              {PANEL_GESTURES.map(g => (
                <GestureCard key={g.name} {...g} />
              ))}
            </div>
          </div>

          {/* Tips */}
          <div>
            <div className="gesture-section-title">Tips for Best Results</div>
            <div className="tips-list">
              {[
                'Hold your hand 30–60 cm from the camera with your palm roughly facing the lens.',
                'Good lighting on your hand matters more than background. A desk lamp pointing at your hand helps.',
                'The graph is centered on your palm anchor point — move your whole hand to pan.',
                'For confirm, pinch and release quickly (under 300ms). Slow pinches will time out without firing.',
                'The mode badge in the top-left always shows current mode (BFS/DFS) and your history depth.',
                'If tracking feels jittery, reduce fast hand movements — the EMA smoother needs a moment to stabilise.',
                'Hold gestures (thumbs-up, victory, open palm) require the pose to be sustained — partial holds are ignored.',
              ].map((tip, i) => (
                <div key={i} className="tip-row">
                  <div className="tip-dot" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
