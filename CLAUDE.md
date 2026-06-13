# ThoughtWalker — CLAUDE.md

Hand-gesture-controlled Obsidian vault explorer. Users navigate their note graph via webcam + MediaPipe hand tracking — no mouse, no keyboard.

**Browser constraint:** Chrome/Edge only (File System Access API). `BrowserGate` enforces this at startup.

---

## Commands

```bash
npm run dev      # start dev server (open in Chrome/Edge only)
npm run build    # tsc + vite build
npm run test     # vitest run (32 tests)
npm run test:watch
```

---

## Architecture

### Component tree (top to bottom)

```
<BrowserGate>                    # gate: Chrome/Edge only
  <SettingsProvider>             # AppSettings from IndexedDB
    <VaultProvider settings>     # graph, rootHandle, openVault(), loadContent()
      <AppContent>               # decides onboarding vs main view
        <Onboarding onDone>      # 5-step wizard (when no vault handle)
        <CameraAndGraphView>     # sets up camera + providers
          <GestureProvider videoRef canvasSize>   # owns HandStateProcessor + GestureDetector
            <NavProvider graph homeNodeId>        # navReducer + dispatch; subscribes to GestureContext
              <MainViewInner>    # the actual UI
```

### Context dependency order

`GestureProvider` must be a parent of `NavProvider` — NavProvider subscribes to gesture events via `GestureContext.subscribe()`.

`NavProvider` must be a parent of any component calling `useNav()`.

### Critical performance rule

**The canvas rAF loop MUST NOT touch React state.** `OverlayCanvas` reads `trackedHandRef.current` (a `useRef`, not state) and draws imperatively each frame. React re-renders only happen for discrete nav state changes (~1Hz), never for hand movement.

---

## File Map

| File | Purpose |
|---|---|
| `src/types.ts` | Single source of truth for all domain types — import everything from here |
| `src/store/db.ts` | IndexedDB via `idb`: vault handle + settings persistence |
| `src/fsapi.d.ts` | Type declarations for File System Access API (not in TS DOM lib) |
| `src/vault/walker.ts` | Async generator yielding every `.md` file from a directory handle |
| `src/vault/parser.ts` | `parseNote(raw, path)` → frontmatter, tags, wikilinks, preview |
| `src/vault/graphBuilder.ts` | `buildVaultGraph(root)` → undirected `VaultGraph` + `fileMtimes` |
| `src/vault/contentLoader.ts` | `loadNoteContent(root, nodeId)` → lazy-loads note body |
| `src/vault/homeResolver.ts` | `resolveHomeNote(graph, settings, fileMtimes)` → starting node id |
| `src/context/VaultContext.tsx` | Vault state, `openVault()`, `loadContent()`, handle restore on mount |
| `src/handtracking/mediapipe.ts` | `createHandLandmarker()` — WASM from CDN, GPU delegate |
| `src/handtracking/useHandLandmarker.ts` | Hook: creates/closes `HandLandmarker` |
| `src/handtracking/useTrackingLoop.ts` | rAF loop calling `detectForVideo` at ~30fps |
| `src/handtracking/handProcessor.ts` | Class `HandStateProcessor`: raw landmarks → `TrackedHand` with EMA smoothing |
| `src/gestures/GestureDetector.ts` | Class: `detect(hand, now) → GestureEvent[]` — all 9 MVP gestures |
| `src/context/GestureContext.tsx` | Owns processor + detector; `subscribe(handler)` + `trackedHandRef` |
| `src/canvas/layoutCalculator.ts` | `computeRadialLayout(...)` — ring positions, carousel, highlight |
| `src/canvas/renderer.ts` | Pure Canvas2D drawing functions (no React) |
| `src/components/OverlayCanvas.tsx` | Canvas over video; imperative rAF loop reading refs |
| `src/state/navReducer.ts` | Pure `navReducer(state, action, graph?)` — all nav state transitions |
| `src/context/NavContext.tsx` | `useReducer(navReducer)` + gesture→action mapping |
| `src/components/ContentPanel.tsx` | Slide-in markdown panel; lazy loads note content |
| `src/components/WikilinkRenderer.tsx` | `renderWithWikilinks(text)` → React nodes with `<span class="wikilink">` |
| `src/context/SettingsContext.tsx` | `AppSettings` persisted to IndexedDB |
| `src/components/Onboarding.tsx` | 5-step wizard: vault → camera → gestures → home note → done |
| `src/components/BrowserGate.tsx` | Renders unsupported message if `showDirectoryPicker` not in window |
| `src/components/CameraFeed.tsx` | `<video>` with `getUserMedia`, CSS-mirrored, `forwardRef` |
| `src/components/GestureGuide.tsx` | In-app gesture reference overlay; opened via `?` button in main view |
| `src/App.tsx` | Root: context tree + routing between onboarding and main view |

---

## Data Structures

```typescript
// Vault
VaultNode { id, title, path, tags, preview, content? }
VaultGraph { nodes: Map<string,VaultNode>; adjacency: Map<string,Set<string>> }
// id = normalized vault-relative path (lowercase, forward slashes, no leading slash)
// adjacency is UNDIRECTED (both directions stored)

// Navigation
NavState { mode, focusedNodeId, historyStack, revealDepth, activeBranchId, carouselOffset, contentPanelOpen }
InteractionMode = 'RadialNav_BFS' | 'RadialNav_DFS' | 'ContentPanel'

// Hand
TrackedHand { landmarks, smoothedAnchor, palmNormalSign, wristAngle, pointingAngle, pinchDistance, wristVelocityX }
// smoothedAnchor is in PIXELS (canvasW/canvasH space)
// all angles in radians
// pinchDistance is normalized [0,1] (dist(lm4,lm8) / handSize)

// Gesture
GestureEventType = 'aim' | 'confirm' | 'back' | 'expand' | 'collapse' | 'cycle_cw' | 'cycle_ccw' | 'toggle_mode' | 'open_panel' | 'close_panel'
```

---

## Gesture Vocabulary (MVP)

| Gesture | Physical action | Trigger |
|---|---|---|
| aim | index finger pointing | continuous — drives canvas highlight |
| confirm | pinch then release | `pinchDistance < 0.15` then `> 0.2` within 300ms |
| back | swipe wrist left | `wristVelocityX > 0.015` × 2 frames; 800ms cooldown |
| expand | pinch → open wide | `dist < 0.15` → `dist > 0.40` within 400ms |
| collapse | open → pinch | `dist > 0.35` → `dist < 0.15` within 400ms |
| cycle cw/ccw | wrist rotation | wrist angle delta `> π/4`; 400ms cooldown |
| toggle_mode | thumbs-up hold | hold 1000ms; fires once; reset on pose break |
| open_panel | flip palm away | palmNormalSign +1→-1 held 500ms |
| close_panel | flip palm toward | palmNormalSign -1→+1 held 500ms |

---

## Nav Reducer Actions

| Action | Effect |
|---|---|
| `CONFIRM { highlightedNodeId }` | Push history; set focus to highlighted node; reset depth/carousel |
| `BACK` | Pop history (no-op if empty) |
| `EXPAND` | revealDepth 1→2 |
| `COLLAPSE` | revealDepth 2→1 |
| `CYCLE_CW/CCW { ring1Count }` | BFS: rotate carouselOffset; DFS: advance activeBranchId |
| `TOGGLE_MODE` | BFS↔DFS; reset activeBranchId, carouselOffset, revealDepth |
| `OPEN_PANEL` / `CLOSE_PANEL` | contentPanelOpen toggle |
| `SET_FOCUS { nodeId }` | Set focus, clear all history |

---

## Canvas Layout Constants

Defined at top of `src/canvas/layoutCalculator.ts`:
- `R1 = 180` — ring1 radius in px
- `R2 = 320` — ring2 radius in px
- `MAX_VISIBLE = 7` — carousel window size
- `CENTER_RADIUS = 32` — center node circle px
- `RING_RADIUS = 20` — ring1 node circle px
- `RING2_RADIUS = 14` — ring2/sub-ring node circle px

Node colors: center=white, BFS ring1=`#4a90d9`, DFS active=`#f5a623`, ring2=`#48d1cc`

---

## EMA Smoothing Constants

Defined in `src/handtracking/handProcessor.ts`:
- `ANCHOR_ALPHA = 0.3` — palm position (lower = smoother, more lag)
- `ANGLE_ALPHA = 0.5` — wrist/pointing angles
- `VEL_ALPHA = 0.4` — wrist velocity

Increase alpha toward 1.0 if response feels sluggish. Decrease toward 0 if graph feels jittery.

---

## Architectural Decisions

**`HandStateProcessor` and `GestureDetector` are classes, not hooks.** They need mutable EMA and debounce state that persists between frames. Both are held in `useRef` inside `GestureContext` to avoid stale closures.

**`trackedHand` is a `useRef`, not `useState`.** Preventing 30fps React re-renders is critical. The canvas reads it directly each frame via `trackedHandRef.current`.

**Canvas bypasses React reconciliation entirely.** The `OverlayCanvas` rAF callback reads from refs and calls Canvas2D directly. No `setState` in the render loop.

**Wikilinks are non-clickable in v1.** `WikilinkRenderer` renders `<span class="wikilink">` only — no navigation from the content panel. Gesture-only navigation is the design.

**Vault adjacency is undirected.** Both outgoing links and backlinks share the same edge. Matches how Obsidian's graph viewer works.

**`gray-matter` bundles fine in Vite** despite being a Node package — Rollup handles it. There's an `eval` warning in build output from its engines.js; this is cosmetic, not a runtime issue.

---

## Known Non-Issues

- `eval` warning in build: from `gray-matter/lib/engines.js`. Not a runtime problem.
- Chunk size warning (>500kB): MediaPipe + gray-matter are large. Split with dynamic imports if needed later.
- `forwardRef` type cast in `CameraFeed.tsx` and `App.tsx`: `videoRef as React.RefObject<HTMLVideoElement>` — React 18 DOM types require non-nullable ref for `<video ref={...}>`.

---

## Phase 2 (Out of Scope for MVP)

Do not implement these until explicitly asked:
- FastTravel mode (jump-to-node by name)
- Voice overlay
- Multi-vault support
- Clickable wikilinks in content panel

---

## Tests

```
src/test/vaultParser.test.ts      — parser, walker (11 tests)
src/test/navReducer.test.ts       — all reducer actions (13 tests)
src/test/gestureDetector.test.ts  — gesture detection (8 tests)
src/test/setup.ts                 — @testing-library/jest-dom setup
```

Run with `npm run test`. All 32 pass.
