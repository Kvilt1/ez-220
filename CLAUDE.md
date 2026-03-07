# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

EZ Piano is a music learning app that connects to a physical MIDI keyboard. The backend controls hardware LEDs (via MIDI note_on with velocity 10) to guide practice, while the frontend provides a visual piano and challenge interface. A mobile-friendly remote control is served at `/remote`.

## Commands

### Backend
```bash
# Activate virtualenv (Python 3.13, located at ./venv)
source venv/bin/activate

# Run the server (auto-detects MIDI keyboard by brand keywords)
python backend/main.py
# Runs on http://localhost:5001
# Remote UI served at http://<local-ip>:5001/remote
```

### Frontend
```bash
cd frontend
npm install
npm run dev      # Vite dev server (connects to backend at localhost:5001)
npm run build    # Build to frontend/dist/
npm run preview  # Preview the build
```

## Architecture

The app is split into two processes that communicate only via Socket.IO WebSockets.

**Backend** (`backend/`):
- `main.py` — Entry point. Silences werkzeug logs, auto-detects MIDI ports by matching brand keywords (keyboard, piano, casio, yamaha, roland, korg, arturia, akai), opens them, then starts Flask-SocketIO on port 5001 bound to `0.0.0.0`.
- `server.py` — All Socket.IO event handlers and challenge state machine. Global mutable state is protected by `challenge_lock`. Uses `challenge_gen` as a generation counter to invalidate stale background threads (e.g. LED flash animations started before a restart). SocketIO is initialized with `logger=False, engineio_logger=False` to suppress polling spam.
- `scale.py` — MIDI note math: `get_scale_notes()` returns MIDI note numbers for a given root/scale/octave. `play_scale_sequence()` sends sequential note_on at velocity=10 to light LEDs. `get_spell_options()` generates spelling challenge options with a guaranteed-incorrect initial state. `DISPLAY_ROOT_NAMES`, `DEGREE_NAMES`, `MAJOR_INTERVALS`, `MINOR_INTERVALS` are defined here.
- `challenges.py` — Static registry of challenge definitions in `_CHALLENGES`. Each entry has `id`, `name`, `description`, `rounds`, `get_roots` (lambda), `is_major`, `octave`, `type`.
- `chords.py` — Chord identification from a set of active MIDI notes (used in practice mode).
- `remote.html` — Self-contained mobile remote control served at `/remote`. Connects via Socket.IO and mirrors the desktop screen state via `screen_change` events.

**Frontend** (`frontend/src/`):
- `socket.js` — Single shared Socket.IO client instance pointing at `localhost:5001`.
- `hooks/useSocket.js` — Subscribes to socket events declaratively; auto-cleans up on unmount.
- `App.jsx` — Root component. Manages screen routing and `activeChallengeId`/`activeChallengeType` state. Routes `challenge-playing` to either `ChallengePlayingScreen` or `ChallengeSpellScreen` based on `activeChallengeType`. Listens to `screen_change` to follow remote navigation.
- `screens/` — One file per screen. Screens subscribe to socket events via `useSocket` and emit commands directly via the shared `socket` instance.
- `components/Piano.jsx` — Visual piano that reflects physical key presses via `physical_key` events and challenge feedback via CSS class `challenge-correct`.

## Key Conventions

**LED control**: Hardware LEDs are driven by MIDI. `note_on` with `velocity=10` = light on; `note_off` = light off. The piano range is MIDI 36–96 (C2–C7). The restart combo is pressing MIDI 36 (low C) and MIDI 96 (high C) within 1 second.

**Challenge types**:
- `builder` — Player presses scale notes sequentially; server tracks step-by-step correctness.
- `spelling` — Player selects note name spellings in the UI; submission handled by `spell_submit_result` event. Physical D2 key (MIDI 38) acts as submit button.
- `degree_finder` — Player presses the key matching a prompted scale degree; server checks pitch class only (`note % 12`).
- `mixed` — Alternates between `spelling` (even rounds) and `degree_finder` (odd rounds). Handled in `_begin_round()` and `_handle_challenge_note()` via `challenge_idx % 2` check.

**Socket event flow** (challenge):
1. Client emits `challenge_start` → server initializes state, sets `remote_screen = 'challenge-playing'`, calls `_begin_round()`
2. Server emits `challenge_prompt` (with round info, type, spell_options or degree) → client shows scale name
3. Physical MIDI input → server emits `challenge_note_correct` / `challenge_note_incorrect`
4. On scale complete → `challenge_scale_complete`, then either next round or `challenge_complete`
5. `_finish_challenge` sets `remote_screen = 'challenge-complete'` and emits `challenge_complete` to all clients

**Multi-client sync** (`screen_change` event):
- Any client action that changes screen emits `screen_change` to the backend.
- Backend stores the new screen in `remote_screen` / `remote_active_challenge_id` and re-broadcasts to ALL OTHER clients (`skip_sid=request.sid`).
- `App.jsx` listens to `screen_change` and updates `screen`, `navMode`, `activeChallengeId`, `activeChallengeType` accordingly.
- Remote (`remote.html`) listens to `screen_change` and calls `showPanel()` accordingly.
- `challenge_start` and `_finish_challenge` also update `remote_screen` directly so `remote_state_sync` (sent on reconnect) always reflects the true current screen.
- `challenge_complete` is broadcast to all clients directly — each client updates its own screen state; no `screen_change` is emitted for this transition.
- `changeScreen()` in App.jsx includes `challenge_type` in the emitted payload so receiving clients know which screen component to render without looking up the challenge registry.

**Remote state on reconnect**: A new client (or page reload) emits `remote_state_request` → server responds with `remote_state_sync` containing current `screen`, `practice_state`, `challenges`, and `active_challenge_id`.

**Adding a challenge**: Add a dict to `_CHALLENGES` in `backend/challenges.py`. If using a new `type`, handle it in `_begin_round()` and `_handle_challenge_note()` in `server.py`, and add a corresponding screen in `frontend/src/screens/` with routing in `App.jsx`.

## Global State (`server.py`)

| Variable | Purpose |
|---|---|
| `challenge_active` | Whether a challenge is currently running |
| `challenge_cfg` | Current challenge config dict |
| `challenge_roots` | Shuffled list of root notes for this run |
| `challenge_idx` | Current round index |
| `challenge_expected` | List of expected MIDI notes for current round |
| `challenge_step` | Current note step within the round (builder) |
| `challenge_wrong` | Wrong note count (for accuracy) |
| `challenge_total` | Total note attempts (for accuracy) |
| `challenge_transitioning` | True while flashing LEDs between rounds (blocks input) |
| `challenge_gen` | Incremented on start/restart to invalidate stale threads |
| `challenge_awaiting_restart` | True on complete screen; allows C+C combo to re-trigger |
| `challenge_degree_idx` | Target degree index for current degree_finder round |
| `remote_screen` | Last known screen (persisted across reconnects) |
| `remote_practice_state` | Last known practice settings (root, is_major, octave, etc.) |
| `remote_active_challenge_id` | Last known active challenge ID |
