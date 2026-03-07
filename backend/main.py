import mido
import sys
import os
import logging
logging.getLogger('werkzeug').setLevel(logging.WARNING)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from server import socketio, app, set_outport, start_midi_input

PORT_KEYWORDS = ["keyboard", "piano", "midi", "casio", "yamaha", "roland", "korg", "arturia", "akai"]

def find_midi_ports():
    outputs = mido.get_output_names()
    inputs = mido.get_input_names()
    out = next((p for p in outputs if any(k in p.lower() for k in PORT_KEYWORDS)), None)
    inp = next((p for p in inputs if any(k in p.lower() for k in PORT_KEYWORDS)), None)
    return out, inp

if __name__ == '__main__':
    out_name, in_name = find_midi_ports()

    if out_name:
        print(f"[MIDI OUT] {out_name}")
        outport = mido.open_output(out_name)
        set_outport(outport)
    else:
        print("[MIDI OUT] No keyboard found — LED features disabled.")

    if in_name:
        print(f"[MIDI IN]  {in_name}")
        start_midi_input(in_name)
    else:
        print("[MIDI IN]  No keyboard found — MIDI input disabled.")

    print("[SERVER] Running on http://localhost:5001")
    socketio.run(app, host='0.0.0.0', port=5001, debug=False, allow_unsafe_werkzeug=True)
