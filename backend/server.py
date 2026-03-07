import mido
import random
import threading
import time
import os
from flask import Flask, send_file, request
from flask_socketio import SocketIO
from flask_cors import CORS

from chords import identify_chord
from scale import DISPLAY_ROOT_NAMES, MAJOR_INTERVALS, MINOR_INTERVALS, DEGREE_NAMES, get_scale_notes, play_scale_sequence, get_spell_options
import challenges as challenge_registry

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
socketio = SocketIO(app, async_mode='threading', cors_allowed_origins="*", logger=False, engineio_logger=False)

outport = None
active_input_notes = set()
lit_notes = []
stop_sequence_flag = threading.Event()

# --- Challenge State ---
challenge_active = False
challenge_cfg = None
challenge_roots = []
challenge_idx = 0
challenge_expected = []
challenge_step = 0
challenge_start_ts = 0.0
challenge_wrong = 0
challenge_total = 0
challenge_transitioning = False
challenge_gen = 0              # incremented on each start/restart to invalidate stale flash threads
challenge_awaiting_restart = False  # True on complete screen; allows C+C combo to re-trigger
challenge_degree_idx = 0       # index into challenge_expected (1–6) for current degree_finder round
challenge_lock = threading.Lock()

# --- Remote State ---
remote_screen = 'practice'
remote_practice_state = {'root': 0, 'is_major': True, 'octave': 4, 'show_all_octaves': False}
remote_active_challenge_id = None

# Restart-combo tracking (lowest C=36, highest C=96)
_RESTART_NOTES = frozenset({36, 96})
_RESTART_WINDOW = 1.0          # seconds within which both must be pressed
_restart_note_ts = {36: 0.0, 96: 0.0}  # last press timestamp per restart note
_suppress_restart_notes = False         # set True briefly to eat wrong-note events for both Cs


def set_outport(port):
    global outport
    outport = port


def start_midi_input(port_name):
    socketio.start_background_task(_midi_input_task, port_name)


@app.route('/')
def index():
    return {'status': 'EZ Piano backend running'}, 200


@socketio.on('play_note')
def handle_play(data):
    if outport:
        outport.send(mido.Message('note_on', note=data['note'], velocity=data.get('velocity', 64), channel=0))


@socketio.on('stop_note')
def handle_stop(data):
    if outport:
        outport.send(mido.Message('note_off', note=data['note'], velocity=0, channel=0))


@app.route('/remote')
def serve_remote():
    return send_file(os.path.join(os.path.dirname(__file__), 'remote.html'))


@socketio.on('scale_change')
def handle_scale_change(data):
    global lit_notes, stop_sequence_flag

    root = data['root']
    is_major = data['is_major']
    octave = data['octave']
    show_all_octaves = data['show_all_octaves']
    remote_practice_state.update({'root': root, 'is_major': is_major, 'octave': octave, 'show_all_octaves': show_all_octaves})

    stop_sequence_flag.set()
    if outport:
        for note in lit_notes:
            outport.send(mido.Message('note_off', note=note, velocity=0, channel=0))

    intervals = MAJOR_INTERVALS if is_major else MINOR_INTERVALS
    lit_notes = get_scale_notes(root, is_major, octave, show_all_octaves)

    note_data = []
    for note in lit_notes:
        interval = (note % 12 - root + 12) % 12
        degree = intervals.index(interval) + 1 if interval in intervals else 0
        note_data.append({'note': note, 'degree': degree})

    scale_name = f"{DISPLAY_ROOT_NAMES[root]} {'Major' if is_major else 'Minor'}"
    socketio.emit('scale_update', {'notes': note_data, 'scale_name': scale_name})

    stop_sequence_flag = threading.Event()
    threading.Thread(
        target=play_scale_sequence,
        args=(lit_notes[:], stop_sequence_flag, outport),
        daemon=True
    ).start()


@socketio.on('challenge_data')
def handle_challenge_data():
    registry = challenge_registry.get_all_challenges()
    card_data = [{'id': c['id'], 'name': c['name'], 'description': c['description'], 'rounds': c['rounds'], 'type': c['type']} for c in registry]
    socketio.emit('challenge_registry', {'challenges': card_data})


@socketio.on('challenge_start')
def handle_challenge_start(data):
    global challenge_active, challenge_cfg, challenge_roots, challenge_idx
    global challenge_step, challenge_expected, challenge_start_ts
    global challenge_wrong, challenge_total, challenge_transitioning, challenge_gen, challenge_awaiting_restart

    cfg = challenge_registry.get_challenge_by_id(data.get('challenge_id', ''))
    if not cfg:
        return

    _wipe_leds()

    with challenge_lock:
        challenge_cfg = cfg
        challenge_roots = cfg['get_roots']()
        challenge_idx = 0
        challenge_step = 0
        challenge_expected = []
        challenge_wrong = 0
        challenge_total = 0
        challenge_transitioning = False
        challenge_start_ts = time.time()
        challenge_gen += 1
        challenge_awaiting_restart = False
        challenge_active = True

    global remote_screen, remote_active_challenge_id
    remote_screen = 'challenge-playing'
    remote_active_challenge_id = cfg['id']

    _begin_round()


def _restart_current_challenge():
    global challenge_active, challenge_roots, challenge_idx, challenge_step
    global challenge_expected, challenge_start_ts, challenge_wrong, challenge_total
    global challenge_transitioning, challenge_gen, challenge_awaiting_restart, _suppress_restart_notes

    with challenge_lock:
        if not challenge_cfg:
            _suppress_restart_notes = False
            return
        cfg = challenge_cfg
        challenge_roots = cfg['get_roots']()
        challenge_idx = 0
        challenge_step = 0
        challenge_expected = []
        challenge_wrong = 0
        challenge_total = 0
        challenge_transitioning = False
        challenge_start_ts = time.time()
        challenge_gen += 1
        challenge_awaiting_restart = False
        challenge_active = True

    _wipe_leds()
    _begin_round()

    with challenge_lock:
        _suppress_restart_notes = False


@socketio.on('challenge_stop')
def handle_challenge_stop():
    global challenge_active, challenge_awaiting_restart
    with challenge_lock:
        challenge_active = False
        challenge_awaiting_restart = False
    _wipe_leds()


def _wipe_leds():
    if outport:
        for note in range(36, 97):
            outport.send(mido.Message('note_off', note=note, velocity=0, channel=0))


def _begin_round():
    global challenge_expected, challenge_step, challenge_transitioning, challenge_degree_idx

    with challenge_lock:
        if not challenge_active:
            return
        root = challenge_roots[challenge_idx]
        cfg = challenge_cfg
        idx = challenge_idx
        total = len(challenge_roots)

    notes = get_scale_notes(root, cfg['is_major'], cfg['octave'], False)

    with challenge_lock:
        challenge_expected = notes
        challenge_step = 0
        challenge_transitioning = False

    scale_name = f"{DISPLAY_ROOT_NAMES[root]} {'Major' if cfg['is_major'] else 'Minor'}"
    ctype = cfg.get('type', 'builder')

    # Determine effective sub-type for mixed challenges
    if ctype == 'mixed':
        sub_type = 'spelling' if idx % 2 == 0 else 'degree_finder'
    else:
        sub_type = ctype

    # Wipe LEDs then light based on sub_type
    if outport:
        for note in range(36, 97):
            outport.send(mido.Message('note_off', note=note, velocity=0, channel=0))

        if sub_type == 'spelling':
            for n in notes[:7]:
                outport.send(mido.Message('note_on', note=n, velocity=10, channel=0))
            outport.send(mido.Message('note_on', note=38, velocity=5, channel=0))
        elif sub_type == 'degree_finder':
            outport.send(mido.Message('note_on', note=notes[0], velocity=10, channel=0))
        else:
            outport.send(mido.Message('note_on', note=notes[0], velocity=10, channel=0))

    payload = {
        'round_idx': idx,
        'total_rounds': total,
        'root_name': DISPLAY_ROOT_NAMES[root],
        'scale_name': scale_name,
        'type': sub_type,
    }

    if sub_type == 'spelling':
        opts, initial = get_spell_options(root, cfg['is_major'])
        payload['spell_options'] = opts
        payload['initial_spellings'] = initial
    elif sub_type == 'degree_finder':
        degree_idx = random.randint(1, 6)
        with challenge_lock:
            challenge_degree_idx = degree_idx
        payload['degree'] = degree_idx
        payload['degree_name'] = DEGREE_NAMES[degree_idx]

    socketio.emit('challenge_prompt', payload)


def _blink_led(note):
    for _ in range(3):
        if outport:
            outport.send(mido.Message('note_on', note=note, velocity=10, channel=0))
        time.sleep(0.12)
        if outport:
            outport.send(mido.Message('note_off', note=note, velocity=0, channel=0))
        time.sleep(0.12)


def _flash_all_leds(notes, callback):
    with challenge_lock:
        my_gen = challenge_gen

    for _ in range(3):
        with challenge_lock:
            if not challenge_active or challenge_gen != my_gen:
                return
        if outport:
            for note in notes:
                outport.send(mido.Message('note_on', note=note, velocity=10, channel=0))
        time.sleep(0.2)
        if outport:
            for note in notes:
                outport.send(mido.Message('note_off', note=note, velocity=0, channel=0))
        time.sleep(0.15)

    with challenge_lock:
        if not challenge_active or challenge_gen != my_gen:
            return

    callback()


def _finish_challenge():
    global challenge_active, challenge_awaiting_restart, remote_screen

    with challenge_lock:
        elapsed = time.time() - challenge_start_ts
        wrong = challenge_wrong
        total = challenge_total
        cfg_id = challenge_cfg['id']
        challenge_active = False
        challenge_awaiting_restart = True

    remote_screen = 'challenge-complete'

    accuracy = round((total - wrong) / total * 100, 1) if total > 0 else 100.0
    _wipe_leds()
    socketio.emit('challenge_complete', {
        'elapsed_seconds': round(elapsed, 2),
        'accuracy_pct': accuracy,
        'challenge_id': cfg_id,
    })


def _handle_chord_detection(msg):
    socketio.emit('chord_update', {'chord': identify_chord(list(active_input_notes))})


def _handle_challenge_note(msg):
    global challenge_step, challenge_idx, challenge_wrong, challenge_total, challenge_transitioning

    if msg.type != 'note_on' or msg.velocity == 0:
        return
    if _suppress_restart_notes and msg.note in _RESTART_NOTES:
        return

    with challenge_lock:
        if not challenge_active or challenge_transitioning:
            return
        cfg = challenge_cfg
        ctype = cfg.get('type', 'builder')

        # Spelling: no note tracking at all
        if ctype == 'spelling':
            return

        # Mixed: degree_finder on odd rounds, spelling on even (handled via spell_submit_result)
        if ctype == 'mixed':
            if challenge_idx % 2 == 0:
                return
            # Degree finder round
            target = challenge_expected[challenge_degree_idx] if challenge_degree_idx < len(challenge_expected) else None
            idx = challenge_idx
            roots_len = len(challenge_roots)
            notes_snapshot = challenge_expected[:]

    if ctype == 'mixed':
        if target is None:
            return
        with challenge_lock:
            challenge_total += 1

        if msg.note % 12 == target % 12:
            if outport:
                outport.send(mido.Message('note_on', note=msg.note, velocity=10, channel=0))
            socketio.emit('challenge_note_correct', {'note': msg.note, 'step': 1, 'total_steps': 1})
            socketio.emit('challenge_scale_complete', {'round_idx': idx, 'total_rounds': roots_len})
            with challenge_lock:
                challenge_transitioning = True
            if idx + 1 >= roots_len:
                threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _finish_challenge), daemon=True).start()
            else:
                with challenge_lock:
                    challenge_idx += 1
                threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _begin_round), daemon=True).start()
        else:
            with challenge_lock:
                challenge_wrong += 1
            socketio.emit('challenge_note_incorrect', {'note': msg.note})
            threading.Thread(target=_blink_led, args=(msg.note,), daemon=True).start()
        return

    # Builder (and any other sequential type)
    with challenge_lock:
        expected = challenge_expected[challenge_step] if challenge_step < len(challenge_expected) else None
        total_steps = len(challenge_expected)

    if expected is None:
        return

    with challenge_lock:
        challenge_total += 1

    if msg.note == expected:
        if outport:
            outport.send(mido.Message('note_on', note=msg.note, velocity=10, channel=0))

        with challenge_lock:
            challenge_step += 1
            step = challenge_step
            idx = challenge_idx
            roots_len = len(challenge_roots)
            notes_snapshot = challenge_expected[:]

        socketio.emit('challenge_note_correct', {'note': msg.note, 'step': step, 'total_steps': total_steps})

        if step >= total_steps:
            socketio.emit('challenge_scale_complete', {'round_idx': idx, 'total_rounds': roots_len})

            with challenge_lock:
                challenge_transitioning = True

            if idx + 1 >= roots_len:
                threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _finish_challenge), daemon=True).start()
            else:
                with challenge_lock:
                    challenge_idx += 1
                threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _begin_round), daemon=True).start()
    else:
        with challenge_lock:
            challenge_wrong += 1

        socketio.emit('challenge_note_incorrect', {'note': msg.note})
        threading.Thread(target=_blink_led, args=(msg.note,), daemon=True).start()


@socketio.on('spell_submit_result')
def handle_spell_submit(data):
    global challenge_idx, challenge_wrong, challenge_total, challenge_transitioning
    
    with challenge_lock:
        if not challenge_active or challenge_transitioning or not challenge_cfg:
            return
        ctype = challenge_cfg.get('type', 'builder')
        if ctype == 'spelling':
            pass  # always allowed
        elif ctype == 'mixed':
            if challenge_idx % 2 != 0:
                return  # odd rounds are degree_finder, not spell
        else:
            return
        idx = challenge_idx
        roots_len = len(challenge_roots)
        challenge_total += 1
        
    submitted = data.get('spellings', [])
    letters = set(s[0] for s in submitted if s)
    correct = len(letters) == 7

    if correct:
        socketio.emit('challenge_note_correct', {'note': 38})
        with challenge_lock:
            challenge_transitioning = True
            notes_snapshot = challenge_expected[:]
            
        socketio.emit('challenge_scale_complete', {'round_idx': idx, 'total_rounds': roots_len})
            
        if idx + 1 >= roots_len:
            threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _finish_challenge), daemon=True).start()
        else:
            with challenge_lock:
                challenge_idx += 1
            threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _begin_round), daemon=True).start()
    else:
        with challenge_lock:
            challenge_wrong += 1
            challenge_transitioning = True
            notes_snapshot = challenge_expected[:]
            
        socketio.emit('challenge_note_incorrect', {'note': 38})
        socketio.emit('challenge_scale_complete', {'round_idx': idx, 'total_rounds': roots_len})
        threading.Thread(target=_blink_led, args=(38,), daemon=True).start()
        
        # We skip to the next one anyway, effectively making them fail that round
        if idx + 1 >= roots_len:
            threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _finish_challenge), daemon=True).start()
        else:
            with challenge_lock:
                challenge_idx += 1
            threading.Thread(target=_flash_all_leds, args=(notes_snapshot, _begin_round), daemon=True).start()


@socketio.on('screen_change')
def handle_screen_change(data):
    global remote_screen, remote_active_challenge_id
    remote_screen = data.get('screen', 'practice')
    if data.get('active_challenge_id'):
        remote_active_challenge_id = data['active_challenge_id']
    socketio.emit('screen_change', data, skip_sid=request.sid)


@socketio.on('remote_state_request')
def handle_remote_state_request():
    registry = challenge_registry.get_all_challenges()
    challenges_data = [{'id': c['id'], 'name': c['name'], 'description': c['description'], 'rounds': c['rounds'], 'type': c['type']} for c in registry]
    with challenge_lock:
        active_id = challenge_cfg['id'] if challenge_cfg else remote_active_challenge_id
    socketio.emit('remote_state_sync', {
        'screen': remote_screen,
        'practice_state': remote_practice_state,
        'challenges': challenges_data,
        'active_challenge_id': active_id,
    })


@socketio.on('remote_spell_confirm')
def handle_remote_spell_confirm():
    socketio.emit('physical_key', {'type': 'on', 'note': 38})


def _midi_input_task(port_name):
    global active_input_notes, _suppress_restart_notes
    with mido.open_input(port_name) as inport:
        for msg in inport:
            if msg.type == 'note_on' and msg.velocity > 0:
                active_input_notes.add(msg.note)
                socketio.emit('physical_key', {'type': 'on', 'note': msg.note})
                if msg.note in _RESTART_NOTES:
                    now = time.time()
                    other = 96 if msg.note == 36 else 36
                    if now - _restart_note_ts[other] <= _RESTART_WINDOW:
                        with challenge_lock:
                            should_restart = challenge_active or challenge_awaiting_restart
                        if should_restart:
                            _suppress_restart_notes = True
                            socketio.start_background_task(_restart_current_challenge)
                    _restart_note_ts[msg.note] = now
            elif msg.type == 'note_off' or (msg.type == 'note_on' and msg.velocity == 0):
                active_input_notes.discard(msg.note)
                socketio.emit('physical_key', {'type': 'off', 'note': msg.note})

            with challenge_lock:
                active = challenge_active
                transitioning = challenge_transitioning

            if active:
                _handle_challenge_note(msg)
            else:
                _handle_chord_detection(msg)
