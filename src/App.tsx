import { useCallback, useEffect, useRef, useState } from 'react'
import { SettingsProvider, useSettings } from './context/SettingsContext'
import { VaultProvider, useVault } from './context/VaultContext'
import { GestureProvider } from './context/GestureContext'
import { NavProvider, useNav } from './context/NavContext'
import BrowserGate from './components/BrowserGate'
import CameraFeed from './components/CameraFeed'
import OverlayCanvas from './components/OverlayCanvas'
import ContentPanel from './components/ContentPanel'
import GestureGuide from './components/GestureGuide'
import DevHUD from './components/DevHUD'
import Onboarding from './components/Onboarding'
import type { VaultGraph } from './types'
import './App.css'

// ── Inner view: has access to NavContext ───────────────────────────────────────

function MainViewInner({
  videoRef,
  graph,
  onStreamReady,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>
  graph: VaultGraph
  onStreamReady: (video: HTMLVideoElement) => void
}) {
  const { navState } = useNav()
  const { settings, updateSettings } = useSettings()
  const containerRef = useRef<HTMLDivElement>(null)
  const [guideOpen, setGuideOpen] = useState(false)

  // Toggle dev mode with D key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'd' || e.key === 'D') {
        updateSettings({ devMode: !settings.devMode })
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [settings.devMode, updateSettings])

  return (
    <div className={`main-view ${navState.contentPanelOpen ? 'panel-open' : ''}`}>
      <div className="camera-canvas-area" ref={containerRef}>
        <CameraFeed ref={videoRef as React.RefObject<HTMLVideoElement>} onStreamReady={onStreamReady} />
        <OverlayCanvas
          navState={navState}
          graph={graph}
          devMode={settings.devMode}
          containerRef={containerRef}
        />
        {settings.devMode && <DevHUD />}
      </div>
      <ContentPanel
        nodeId={navState.focusedNodeId}
        isOpen={navState.contentPanelOpen}
      />
      <button
        className="help-btn"
        onClick={() => setGuideOpen(true)}
        aria-label="Gesture guide"
        title="Gesture guide"
      >
        ?
      </button>
      {guideOpen && <GestureGuide onClose={() => setGuideOpen(false)} />}
    </div>
  )
}

// ── Camera + providers layer (bridges video ref to gesture/nav contexts) ───────

function CameraAndGraphView({
  graph,
  homeNodeId,
}: {
  graph: VaultGraph
  homeNodeId: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [canvasSize, setCanvasSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  })

  const handleStreamReady = useCallback((video: HTMLVideoElement) => {
    const w = video.videoWidth || window.innerWidth
    const h = video.videoHeight || window.innerHeight
    setCanvasSize({ width: w, height: h })
  }, [])

  return (
    <GestureProvider videoRef={videoRef} canvasSize={canvasSize}>
      <NavProvider graph={graph} homeNodeId={homeNodeId}>
        <MainViewInner
          videoRef={videoRef}
          graph={graph}
          onStreamReady={handleStreamReady}
        />
      </NavProvider>
    </GestureProvider>
  )
}

// ── AppContent: decides between onboarding and main view ──────────────────────

function AppContent() {
  const { rootHandle, graph, homeNodeId, loadingState, parseProgress, error } = useVault()
  const [onboardingDone, setOnboardingDone] = useState(false)

  const showOnboarding = !rootHandle && !onboardingDone

  if (loadingState === 'parsing') {
    const pct =
      parseProgress.total > 0
        ? Math.round((parseProgress.parsed / parseProgress.total) * 100)
        : 0
    return (
      <div className="parse-progress">
        <div className="parse-progress-text">
          Parsing vault… {parseProgress.parsed}/{parseProgress.total || '?'}
        </div>
        <div className="parse-progress-bar-track">
          <div className="parse-progress-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
    )
  }

  if (loadingState === 'error') {
    return (
      <div className="vault-error">
        <h2>Vault Error</h2>
        <p>{error}</p>
      </div>
    )
  }

  return (
    <>
      {showOnboarding && <Onboarding onDone={() => setOnboardingDone(true)} />}
      {graph && homeNodeId && (
        <CameraAndGraphView graph={graph} homeNodeId={homeNodeId} />
      )}
    </>
  )
}

// ── VaultProvider needs settings; bridge via wrapper ──────────────────────────

function VaultAndContent() {
  const { settings } = useSettings()
  return (
    <VaultProvider settings={settings}>
      <AppContent />
    </VaultProvider>
  )
}

// ── Root ──────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <BrowserGate>
      <SettingsProvider>
        <VaultAndContent />
      </SettingsProvider>
    </BrowserGate>
  )
}
