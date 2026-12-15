# Product Requirements Document (PRD)
**Project Name:** Hearth (Working Title)  
**Document Version:** 1.0  
**Status:** Draft / Ready for Engineering Review  

---

## 1. Executive Summary & Vision
### 1.1 Problem Statement
Remote and hybrid teams suffer from two competing problems: **scheduling friction** (needing a calendar link just to ask a 30-second question) and **surveillance fatigue** (always-on webcam grids that feel invasive and exhausting). Traditional chat tools flatten human presence into binary green/red dots, stripping away the ambient social cues and spontaneous hallway moments that make in-person offices feel warm and collaborative.

### 1.2 Product Vision
**Hearth** is a human-centric virtual workspace that restores the natural flow of working together in person. It replaces meeting links and rigid status indicators with spatial awareness, zero-friction walk-up audio, expressive micro-cues, and persistent collaborative rooms—while strictly respecting deep-focus boundaries.

### 1.3 Success Metrics (KPIs)
* **Spontaneous Interaction Rate:** $\ge 60\%$ of daily voice huddles initiated without a calendar invite or pre-scheduled link.
* **Audio-First Adoption:** $\ge 75\%$ of quick huddles resolved via spatial audio or screen share without requiring webcam activation.
* **Daily Active Presence (DAP):** $\ge 80\%$ of workspace members keeping the workspace open during core working hours.
* **Time-to-Connect:** $< 2\text{ seconds}$ from clicking/walking up to a teammate to establishing crystal-clear voice audio.

---

## 2. Target Audience & User Personas
1. **The Maker / Engineer ("Deep Focus Maya")**
   * *Needs:* Uninterrupted flow states, clear visual signals when she is heads-down, and ultra-fast voice + screen annotation when unblocking a teammate.
2. **The Product / Design Lead ("Collaborative Leo")**
   * *Needs:* Quick pulse checks, persistent whiteboards per project room, and effortless transitions from a 2-person chat into a 4-person design critique.
3. **The Remote Team Lead ("Culture-First Priya")**
   * *Needs:* Organic team bonding across time zones without forced "virtual happy hours," plus async recaps so nobody misses key decisions made in impromptu huddles.

---

## 3. User Roles & Permissions
| Role | Permissions & Capabilities |
| :--- | :--- |
| **Workspace Owner / Admin** | Manage billing, customize office floorplan/rooms, configure integrations (Google Calendar, Slack, GitHub), and manage member roles. |
| **Member** | Customize personal desk, move freely across rooms, set contextual states, initiate knocks/shoulder taps, annotate screens, and leave desk Post-Its. |
| **Guest (External)** | Access a single designated room via a temporary invite link; cannot roam the floorplan, view private rooms, or access team-wide directories. |

---

## 4. Functional Requirements

### Phase 1: MVP (P0 — Core Experience)

#### 4.1 Interactive Spatial Floorplan & Zones
* **Description:** A 2D interactive office canvas divided into distinct functional zones (*Open Floor*, *Focus Quiet Zone*, *Meeting Rooms*, and *Watercooler Lounge*).
* **Acceptance Criteria:**
  * Users can move their avatar smoothly via click-to-move, drag, or `WASD`/Arrow keys at 60fps.
  * Entering a walled *Meeting Room* isolates audio exclusively to occupants inside that room.
  * Avatar positions broadcast to all active workspace members in $< 100\text{ms}$.

#### 4.2 Contextual "Desk" States & Ambient Presence
* **Description:** Expressive visual states replacing binary online/offline dots.
* **Acceptance Criteria:**
  * Users can toggle between preset states: **Open Door** (Happy to Chat), **Headphones On** (Deep Focus), **Grabbing Coffee** (Away/BRB), and **Pairing** (Open to drop-ins).
  * Users can set an optional **Live Activity Pointer** (e.g., *"Reviewing Q3 Figma"* or *"Debugging Auth"*) displayed subtly beneath their avatar.

#### 4.3 Zero-Friction Walk-Over Audio & Ephemeral Huddles
* **Description:** Proximity-based voice connections that require zero links or call-accept modals when users are in *Open Door* mode.
* **Acceptance Criteria:**
  * **Spatial Proximity Audio:** Moving within a configurable radius smoothly attenuates teammate audio volume based on distance.
  * **Ephemeral Huddle Bubbles:** Dragging two or more avatars together (or stepping onto a huddle mat) dynamically generates a private audio bubble that dissolves automatically when participants walk away.
  * **Audio-First Escalation:** All connections default to audio-only; users can toggle camera or screen share with a single click without dropping the voice stream.

#### 4.4 Gentle "Knock" & Push-to-Talk "Shoulder Tap"
* **Description:** Low-friction boundary-respecting ways to initiate contact.
* **Acceptance Criteria:**
  * **Gentle Knock / Wave:** Clicking a teammate in *Headphones On* mode triggers a subtle visual wave and soft chime. The recipient sees a non-blocking toast with two one-click responses: *Accept (Opens Audio)* or *Give me 5 mins*.
  * **Push-to-Talk Shoulder Tap:** Holding a designated hotkey (e.g., `Alt + T`) while targeting an *Open Door* teammate opens an instant, walkie-talkie style voice burst (capped at 15 seconds) without launching a call UI.

#### 4.5 Multi-Cursor Live Screen Annotation
* **Description:** Collaborative pointing and drawing directly on top of shared screens.
* **Acceptance Criteria:**
  * When a user shares their screen, all huddle participants see real-time named cursors over the video stream.
  * Viewers can draw temporary fading laser strokes or drop ephemeral sticky pointers to highlight UI elements or code lines.

---

### Phase 2: Fast Follow (P1 — Async Bridges & Persistence)

#### 4.6 Persistent Room Artifacts & Multiplayer Canvas
* **Description:** Every room acts as a living project space.
* **Acceptance Criteria:**
  * Each room stores an embedded multiplayer whiteboard, markdown scratchpad, and pinned links that persist after all participants leave.

#### 4.7 Desk Post-It Notes & Calendar DND Shields
* **Description:** Warm asynchronous communication and automatic focus protection.
* **Acceptance Criteria:**
  * Members can stick a visual Post-It note onto an offline teammate's desk; the note greets the recipient upon their next login.
  * Two-way Google/Outlook Calendar sync automatically activates a visual **Do Not Disturb Shield** around a user's desk during scheduled external calls or focus blocks.

#### 4.8 Ambient Soundscapes & Lofi Quiet Zones
* **Description:** Shared background audio for co-working companionship.
* **Acceptance Criteria:**
  * Quiet Zones feature optional synced ambient tracks (rain, coffee shop murmur, lofi beats) with independent local volume and mute controls.

---

### Phase 3: Future Vision (P2 — Culture & AI Workflows)

#### 4.9 The "Watercooler" & Coffee Roulette
* **Description:** Structured serendipity for remote team bonding.
* **Acceptance Criteria:**
  * Entering the Watercooler Lounge displays a daily conversation prompt card and offers an opt-in "5-Minute Coffee Match" with another idle teammate.

#### 4.10 Auto-Captured "Hallway" Recaps
* **Description:** Lightweight AI documentation for spontaneous decisions.
* **Acceptance Criteria:**
  * Participants can toggle "Capture Recap" during a huddle; upon ending, an AI agent posts a concise 3-bullet summary of action items and decisions into the room's persistent thread.

#### 4.11 Customizable Personal Desks & Micro-Reactions
* **Description:** Self-expression and celebratory feedback.
* **Acceptance Criteria:**
  * Users can decorate their desk with visual trinkets, status quotes, and optional Spotify "Now Playing" badges.
  * Floating emoji bursts and interactive avatar high-fives during demos or celebrations.

---

## 5. Non-Functional Requirements & Privacy
1. **Ultra-Low Audio Latency:** End-to-end WebRTC voice latency must remain under $200\text{ms}$ globally via edge SFU routing.
2. **Privacy by Default:** Webcams and microphones must **never** activate automatically without explicit user initiation or mutual knock acceptance. No silent background audio monitoring.
3. **Browser & Desktop Parity:** Full functionality in Chromium, Firefox, and Safari browsers, wrapped in a lightweight desktop shell (Tauri/Electron) for global push-to-talk hotkeys.
4. **Performance:** Client memory footprint under $350\text{MB}$ during active 10-person spatial audio sessions.

---

## 6. Recommended Technical Architecture
* **Frontend:** Next.js (TypeScript), Tailwind CSS, HTML5 Canvas / PixiJS (2D spatial floorplan), Tldraw SDK (multiplayer whiteboard & screen annotations).
* **Real-Time Media (SFU):** LiveKit (WebRTC Selective Forwarding Unit with spatial audio attenuation and screen-share tracks).
* **Real-Time State & Signaling:** NestJS + Socket.io (WebSockets) backed by Redis Pub/Sub for ephemeral `(x, y)` coordinates and huddle bubble state.
* **Collaborative Data Sync:** Yjs (CRDT) for conflict-free persistent whiteboards and scratchpads.
* **Database & Auth:** PostgreSQL (Supabase/Neon) with Clerk or NextAuth (Google/Magic Link OAuth).
* **AI Pipeline:** Deepgram (streaming Speech-to-Text) + Gemini / OpenAI API for opt-in hallway huddle recaps.

---

## 7. Application Route & Page Map
1. **`/` — Landing & Interactive Sandbox:** Live playable mini-office on the hero section allowing visitors to test spatial audio and movement without signing up.
2. **`/login` & `/onboarding` — Frictionless Entry:** OAuth/Magic-link login, audio device test, and 30-second personal desk setup.
3. **`/workspace/[slug]` — Main Virtual Office (Core Shell):** Full-screen spatial floorplan, floating desk-state & mic controls, and a collapsible drawer for room threads, AI recaps, and quick-walk member directory.
4. **`/workspace/[slug]/room/[roomId]` — Focused Collaboration View:** Maximized screen-share/annotation or multiplayer whiteboard view while maintaining background spatial audio.
5. **`/workspace/[slug]/settings` — Space Builder & Integrations:** Drag-and-drop office layout editor, member permissions, and Calendar/Slack integrations.
6. **`/invite/[token]` — One-Click Guest Lobby:** Zero-signup audio check and direct entry into a single authorized meeting room.