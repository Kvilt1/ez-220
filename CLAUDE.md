# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

EZ Piano is a music learning app that connects to a physical MIDI keyboard. The backend controls hardware LEDs (via MIDI note_on with velocity 10) to guide practice, while the frontend provides a visual piano and challenge interface.

## Commands

### Backend
```bash
# Activate virtualenv (Python 3.13, located at ./venv)
source venv/bin/activate

# Run the server (auto-detects MIDI keyboard by brand keywords)
python backend/main.py
# Runs on http://localhost:5001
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
- `main.py` — Entry point. Auto-detects MIDI ports by matching brand keywords (keyboard, piano, casio, etc.), opens them, then starts the Flask-SocketIO server on port 5001.
- `server.py` — All Socket.IO event handlers and challenge state machine. Global mutable state (challenge_active, challenge_idx, etc.) is protected by `challenge_lock`. Uses `challenge_gen` as a generation counter to invalidate stale background threads (e.g., LED flash animations started before a restart).
- `scale.py` — MIDI note math: `get_scale_notes()` returns MIDI note numbers for a given root/scale/octave. `play_scale_sequence()` sends sequential note_on messages at velocity=10 to light LEDs. `get_spell_options()` generates spelling challenge options with a guaranteed-incorrect initial state.
- `challenges.py` — Static registry of challenge definitions. Each challenge has a `type` field (`"builder"` or `"spelling"`) and a `get_roots` lambda.
- `chords.py` — Chord identification from a set of active MIDI notes (used in practice mode).

**Frontend** (`frontend/src/`):
- `socket.js` — Single shared Socket.IO client instance pointing at `localhost:5001`.
- `hooks/useSocket.js` — Subscribes to socket events declaratively; auto-cleans up on unmount.
- `App.jsx` — Root component. Manages screen routing (`practice`, `challenge-selector`, `challenge-playing`, `challenge-complete`) and `activeChallengeId` state. Routes `challenge-playing` to either `ChallengePlayingScreen` or `ChallengeSpellScreen` based on challenge ID.
- `screens/` — One file per screen. Screens subscribe to socket events via `useSocket` and emit commands directly via the shared `socket` instance.
- `components/Piano.jsx` — Visual piano that reflects physical key presses via `physical_key` events and challenge feedback via CSS class `challenge-correct`.

## Key Conventions

**LED control**: Hardware LEDs are driven by MIDI. `note_on` with `velocity=10` = light on; `note_off` = light off. The piano range is MIDI 36–96 (C2–C7). The restart combo is pressing MIDI 36 (low C) and 96 (high C) within 1 second.

**Challenge types**:
- `builder` — Player presses scale notes sequentially; server tracks step-by-step correctness.
- `spelling` — Player selects note name spellings in the UI; submission handled by `spell_submit_result` event. The physical D2 key (MIDI 38) acts as a submit button.

**Socket event flow** (challenge):
1. Client emits `challenge_start` → server initializes state, calls `_begin_round()`
2. Server emits `challenge_prompt` (with round info) → client shows scale name
3. Physical MIDI input → server emits `challenge_note_correct` / `challenge_note_incorrect`
4. On scale complete → `challenge_scale_complete`, then either next round or `challenge_complete`

**Adding a challenge**: Add a dict to `_CHALLENGES` in `backend/challenges.py`. If using a new `type`, handle it in `_begin_round()` and `_handle_challenge_note()` in `server.py`, and add a corresponding screen in `frontend/src/screens/` with routing in `App.jsx`.
