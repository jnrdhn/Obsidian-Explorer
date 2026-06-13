# ThoughtWalker — Design Document

**A gesture-controlled navigator for Obsidian vaults**

---

## 1. Vision

ThoughtWalker turns your Obsidian vault into a graph you explore with your hand. Point a webcam at yourself, and a radial cluster of notes appears anchored to your hand — the note you're "holding" sits at your palm, its linked notes ring around it. Pointing your finger highlights a neighbor; a pinch drills into it; a swipe goes back. Two exploration modes — BFS (reveal everything nearby at once) and DFS (drill into one thread at a time) — let you choose between a wide-angle view of your knowledge graph and a focused, linear walk through it.

The interaction is read-only navigation (no editing) and entirely gesture-driven, with the camera feed itself as the visual backdrop — the UI feels like it's floating in your hand, not displayed on a separate dashboard.

---

## 2. Goals & Non-Goals

**Goals (v1):**
- Navigate an Obsidian vault hands-free via webcam gestures
- Support both BFS-style (breadth) and DFS-style (depth) exploration of the note graph
- Read note content without leaving gesture mode
- Feel responsive and "physical" — the graph follows your hand

**Non-Goals (v1):**
- No editing, writing, or modifying vault files (strictly read-only)
- No voice input or multi-modal combos
- No multi-hand gestures (single hand only)
- No cloud sync, multi-device, or multi-vault support
- No mobile/AR — desktop browser + webcam only

---

## 3. Platform & Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| App framework | React + TypeScript | |
| Hand tracking | MediaPipe Tasks Vision — **HandLandmarker** | Raw 21-landmark output per hand; prebuilt Gesture Recognizer rejected — too limited for continuous values (pinch tightness, finger angle, wrist roll) |
| Rendering | Canvas2D overlay composited over `<video>` | More performant than DOM/SVG for a constantly hand-following UI at ~30fps |
| Vault access | File System Access API | **Chrome/Edge only** — Firefox and Safari do not support this API |
| Markdown parsing | `gray-matter` (frontmatter) + custom regex (wikilinks, tags) | |
| State | React state/context | No external state library needed at this scope |

---

## 4. Data Layer

### 4.1 Vault Ingestion
- On first load, the user grants folder access via the File System Access directory picker
- App recursively walks the directory tree for `.md` files
- Note: browsers may not persist folder-handle permissions across sessions — app should store the handle in IndexedDB and re-prompt for permission if revoked

### 4.2 Parsing
For each `.md` file:
- Parse frontmatter via `gray-matter`
- Extract title (frontmatter `title` field, falling back to filename without extension)
- Extract wikilinks via regex matching `[[Note Name]]` and `[[Note Name|Alias]]`
- Extract tags via frontmatter `tags` field and inline `#tag` matches
- Extract a preview string (first paragraph or first ~150 chars of body, stripped of markdown syntax)

### 4.3 Graph Schema

```typescript
interface VaultNode {
  id: string;          // normalized vault-relative path
  title: string;
  path: string;
  tags: string[];
  preview: string;      // short excerpt, eagerly loaded
  content?: string;     // full markdown body, lazy-loaded on focus
}

interface VaultGraph {
  nodes: Map<string, VaultNode>;
  adjacency: Map<string, Set<string>>; // undirected: outgoing links ∪ backlinks
}
```

### 4.4 Edge Directionality
Edges are **undirected**. `adjacency[A]` includes `B` if A links to B *or* B links to A (matches Obsidian's own graph view, avoids dead-ends during exploration). Backlinks are computed as a reverse index during the initial parse pass.

### 4.5 Home Note Resolution
- Settings store an optional `homeNotePath` (e.g. `"Home.md"`)
- On load: if set and the file exists, start there
- Fallback: most-recently-modified note in the vault (via file `mtime` from the File System Access API)

### 4.6 Performance Considerations
- Eagerly parse frontmatter, links, tags, and preview for **all** notes (cheap, needed for graph structure)
- Lazily load full `content` only when a note becomes the focused/center node or is opened in the content panel
- Target: smooth initial parse up to ~2,000 notes; if exceeded, show a loading indicator and consider chunked/background parsing

---

## 5. Visualization & Layout

### 5.1 Camera Layer
- Full-viewport `<video>` element, **mirrored** (`scaleX(-1)`) — selfie-style, so moving your hand right moves it right on screen
- Optional toggle to overlay the raw hand-landmark skeleton (useful for debugging/calibration)

### 5.2 Radial Graph Overlay
- **Anchor point**: palm centroid (average of landmarks 0, 5, 9, 13, 17), smoothed via exponential moving average to reduce jitter
- The entire radial cluster follows this anchor point around the frame — the graph feels like it's resting in your hand
- **Center**: the currently focused note, rendered as a label/icon at the anchor point
- **1-hop ring**: neighbors arranged at fixed radius R1 around the anchor, at evenly-spaced angles
- **Highlight cursor**: the angle of your index finger (vector from landmark 5 → 8) relative to the anchor determines which ring item is currently highlighted — a live "clock hand" sweeping the ring

### 5.3 BFS Visualization
- When depth 2 is revealed, a second ring at radius R2 > R1 shows all 2-hop neighbors (deduplicated against nodes already shown)
- Both rings are visible simultaneously — a true "wide view" of the local graph

### 5.4 DFS Visualization
- Only **one** 1-hop neighbor is the "active branch" at a time
- When depth 2 is revealed, the active branch's children render as a smaller sub-ring positioned around *that neighbor's* location (not around the palm) — visually communicating "drilling into this thread"
- All other 1-hop neighbors remain visible but un-expanded

### 5.5 Hub Node Carousel
- If a ring has more than **N = 7** neighbors, only N are rendered in the visible window at once
- Nodes just outside the window render partially, blurred/faded — a visual cue that more exist
- The cycle gesture rotates this window

### 5.6 Content Panel
- Slides in from the right, occupying ~40–45% of viewport width
- Renders the focused note's markdown via `react-markdown`
- Wikilinks render as styled (non-interactive) text in v1 — not clickable, since navigation happens via the radial graph
- The camera + radial overlay compress into the remaining ~55–60% width while the panel is open

### 5.7 Mode Indicator
- Persistent small badge (e.g. top-left) showing:
  - Current traversal mode: **BFS** / **DFS**
  - Breadcrumb depth (history stack size)

### 5.8 Visual Language (proposed defaults, iterate freely)
- BFS mode: cool tones (blue/teal) for rings
- DFS mode: warm tones (amber/orange) for the active-branch sub-ring
- Center node: distinct neutral color (white/gray), larger than ring nodes
- Carousel overflow nodes: 40% opacity + blur

---

## 6. Interaction Model

### 6.1 Modes
- **Radial Navigation** (default) — sub-modes BFS / DFS
- **Content Panel** — overlay state, entered/exited from Radial Navigation
- **Fast-Travel** (Phase 2) — full-graph overview with momentum-based panning

### 6.2 State Machine

```mermaid
stateDiagram-v2
    [*] --> RadialNav_BFS
    RadialNav_BFS --> RadialNav_DFS: toggle BFS/DFS (gesture 7)
    RadialNav_DFS --> RadialNav_BFS: toggle BFS/DFS (gesture 7)

    RadialNav_BFS --> RadialNav_BFS: aim (1) / confirm (2) / back (3) / expand-collapse (4,5) / cycle carousel (6)
    RadialNav_DFS --> RadialNav_DFS: aim (1) / confirm (2) / back (3) / expand-collapse (4,5) / cycle branch (6)

    RadialNav_BFS --> ContentPanel: open content (8)
    RadialNav_DFS --> ContentPanel: open content (8)
    ContentPanel --> RadialNav_BFS: close content (9)
    ContentPanel --> RadialNav_DFS: close content (9)

    RadialNav_BFS --> FastTravel: enter fast travel (10) [Phase 2]
    RadialNav_DFS --> FastTravel: enter fast travel (10) [Phase 2]
    FastTravel --> RadialNav_BFS: land on node (13) [Phase 2]
```

---

## 7. Navigation Semantics

### 7.1 History & Back
- Each "confirm/drill-in" (gesture 2) pushes the previously-focused node ID, plus its depth-reveal state, onto a history stack
- "Go back" (gesture 3) pops the stack and restores the previous focus + reveal state
- At the root of history, "go back" is a no-op (with a subtle visual bounce/feedback)

### 7.2 BFS Depth-Reveal
- **Expand** (gesture 4): reveal the depth+1 ring — for the focused node, this means all neighbors-of-1-hop-neighbors, deduplicated and excluding nodes already shown
- **Collapse** (gesture 5): remove the outermost revealed ring
- Cycling (gesture 6) only matters here if a ring has carousel overflow (hub nodes) — rotates the visible window

### 7.3 DFS Depth-Reveal
- **Active branch**: the single 1-hop neighbor whose children can be expanded. Default active branch = whichever neighbor is currently highlighted (gesture 1) at the moment of expansion; if none, defaults to the topmost (12 o'clock) ring position
- **Expand** (gesture 4): reveal the active branch's children as a sub-ring around that branch
- **Cycle** (gesture 6): collapse the current active branch's sub-ring, advance the active branch to the next neighbor (carousel order), reveal *its* children. If the 1-hop ring also has carousel overflow, cycling advances both the visible window and the active branch together
- **Collapse** (gesture 5): hide the active branch's sub-ring entirely

### 7.4 Traversal Graph
- Undirected adjacency (Section 4.4); self-links and duplicate links deduplicated during parse

---

## 8. Gesture Vocabulary

| # | Action | Mode | Gesture | Detection Approach (MediaPipe landmarks) |
|---|---|---|---|---|
| 1 | Aim/highlight a neighbor | Radial (continuous) | Index-finger pointing direction | Angle of vector (landmark 5 → 8) relative to palm anchor; maps continuously to ring position |
| 2 | Confirm / drill in (push history) | Radial | Quick pinch while pointing | Distance(landmark 4, landmark 8) drops below threshold then releases, within a short window |
| 3 | Go back (pop history) | Radial | Swipe hand left | Anchor point's x-velocity exceeds threshold in negative (mirrored-left) direction |
| 4 | Expand depth | Radial | Pinch-then-spread | Distance(4,8) starts low, then rapidly increases past a threshold within a short window |
| 5 | Collapse depth | Radial | Spread-then-pinch | Reverse of #4 — distance(4,8) starts high, rapidly decreases |
| 6 | Cycle (DFS branch / carousel window) | Radial | Rotate wrist (CW/CCW) | Angle of vector (landmark 0 → 9) relative to frame; rotation past threshold in either direction triggers cycle forward/backward |
| 7 | Toggle BFS ↔ DFS | Radial | Hold thumbs-up ~1s | Thumb (landmark 4) extended away from curled fingers (8,12,16,20 below PIPs), held for duration |
| 8 | Open content panel | Radial | Flip hand 180°, hold briefly | Sign of palm-normal (cross product of vectors 0→5 and 0→17) flips from "palm facing camera" to "back of hand facing camera," held |
| 9 | Close content panel | Content Panel | Flip hand back | Reverse of #8 |
| 10 | Enter fast-travel | Radial | Open palm, fingers fully spread, hold ~1s | All fingertips (4,8,12,16,20) extended and spread beyond a pairwise-distance threshold, held |
| 11 | Steer direction | Fast-Travel | Tilt/roll hand | Hand orientation (roll/pitch derived from landmark plane) maps to a direction vector |
| 12 | Set speed | Fast-Travel | Pinch tightness | Distance(4,8), normalized by hand size — continuous, tighter = faster |
| 13 | Land on node / exit | Fast-Travel | Closed fist, held briefly | All fingertips curled below PIP joints, held for duration |

### 8.1 Neutral Pose & Trigger Debounce
- **Neutral pose**: a relaxed open hand, fingers naturally slightly curled (not fully extended into any defined gesture), roughly stationary
- After any **discrete** gesture (2, 3, 4, 5, 6, 7, 8, 9, 10, 13) triggers an action, the hand must return to neutral before that gesture (or any gesture sharing its underlying signal) can re-trigger — prevents repeat-firing while a pose is held
- **Continuous** gestures (1, 11, 12) are exempt from debounce and update every frame

### 8.2 Known Collision Risks (flag for playtesting)
- Gestures 2, 4, and 5 all involve thumb-index proximity (`distance(4,8)`) but differ in trajectory/timing — tuning thresholds and time windows will need iteration
- Gesture 12 (pinch tightness, continuous) shares the same landmark pair as 2/4/5, but is isolated by mode (Fast-Travel only), avoiding cross-mode collision

---

## 9. MVP (Phase 1) Scope

**In scope:**
- Vault ingestion via File System Access API, full parsing pipeline (Section 4)
- Radial navigation overlay anchored to hand, mirrored camera background (Section 5.1–5.2, 5.6–5.8)
- BFS and DFS depth-reveal, including hub-node carousel (Sections 5.3–5.5, 7.2–7.3)
- Gestures 1–9 (aim, confirm, back, expand, collapse, cycle, BFS/DFS toggle, open/close content panel)
- Content panel with rendered markdown (read-only)
- History stack / back navigation
- Home note resolution + basic settings (vault folder, home note path)
- Onboarding flow (Section 11)

**Out of scope for MVP:** everything in Phase 2.

---

## 10. Phase 2 Scope

- Fast-Travel mode: full-graph overview, momentum-based panning, gestures 10–13
- Visual design refinement of the full-graph overview (likely a translucent force-directed or grid layout spanning the viewport, distinct from the radial hand-anchored view)

---

## 11. Onboarding / First-Run Flow

1. Landing screen (no camera yet): "Select your vault folder" — triggers File System Access directory picker
2. Camera permission prompt
3. Brief gesture tutorial overlay — static illustrations of gestures 1–9, dismissable, re-accessible from settings
4. Optional: set Home note path in settings (defaults to most-recently-modified if skipped)
5. Enter Radial Navigation Mode (BFS default) at the Home note

---

## 12. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Camera + hand tracking frame rate | ~30fps on consumer webcam, no dedicated GPU assumed (MediaPipe WASM backend; GPU backend if available) |
| Gesture-to-action latency | < 150ms perceived |
| Browser support | Chrome / Edge (File System Access API dependency) — Firefox and Safari explicitly unsupported until they adopt the API |
| Vault size | Smooth up to ~2,000 notes with eager metadata parse + lazy content load (Section 4.6) |

---

## 13. Open Risks & Considerations

- **Gesture ambiguity**: see Section 8.2 — pinch-based gestures (2, 4, 5) need careful threshold/timing tuning to avoid misfires
- **File System Access permission persistence**: browsers may not retain folder-handle permissions across sessions; plan for an IndexedDB-stored handle + permission re-request flow on reload
- **Hand-tracking jitter**: EMA smoothing on the anchor point and pointing angle (Section 5.2) is essential — unsmoothed tracking will make the radial cluster feel "nervous"
- **Lighting/background sensitivity**: MediaPipe hand detection degrades in poor lighting or cluttered backgrounds — onboarding should include a brief guidance note
- **Large vault parse time**: initial directory walk + parse for large vaults may need a loading indicator or chunked/background processing
- **DFS active-branch defaulting**: the rule in Section 7.3 (default to highlighted node, else 12 o'clock) is a starting assumption — validate it feels natural during implementation
