import mido

# Display names use dual sharp/flat notation for UI readability
DISPLAY_ROOT_NAMES = ["C", "C# / Db", "D", "D# / Eb", "E", "F", "F# / Gb", "G", "G# / Ab", "A", "A# / Bb", "B"]

MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11]
MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10]


def get_scale_notes(root, is_major, octave, show_all_octaves):
    """Returns a list of MIDI note numbers for the given scale state."""
    intervals = MAJOR_INTERVALS if is_major else MINOR_INTERVALS
    notes = []
    if show_all_octaves:
        for oct_base in range(36, 97, 12):
            for interval in intervals:
                note = oct_base + root + interval
                if 36 <= note <= 96:
                    notes.append(note)
    else:
        base_note = (octave + 1) * 12
        for interval in intervals:
            note = base_note + root + interval
            if 0 <= note <= 127:
                notes.append(note)
        top_note = base_note + root + 12
        if 0 <= top_note <= 127:
            notes.append(top_note)
    return notes


def play_scale_sequence(notes, stop_flag, outport):
    """Sends MIDI note_on messages sequentially to light hardware LEDs."""
    for note in notes:
        if stop_flag.is_set():
            break
        if outport:
            outport.send(mido.Message('note_on', note=note, velocity=10, channel=0))
        stop_flag.wait(0.25)
