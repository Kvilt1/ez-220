import mido
import random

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


DEGREE_NAMES = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th']

PITCH_SPELLINGS = {
    0: ['C', 'B#'],
    1: ['C#', 'Db'],
    2: ['D'],
    3: ['Eb', 'D#'],
    4: ['E', 'Fb'],
    5: ['F', 'E#'],
    6: ['F#', 'Gb'],
    7: ['G'],
    8: ['Ab', 'G#'],
    9: ['A'],
    10: ['Bb', 'A#'],
    11: ['B', 'Cb']
}


def get_spell_options(root, is_major):
    # Get the 7 unique scale notes starting from C4 (midi 60) for consistency, or just from the root
    # To keep it simple, just use octave 4 and don't show all octaves
    notes = get_scale_notes(root, is_major, 4, False)
    if len(notes) > 7:
        notes = notes[:7]
        
    options_per_note = []
    
    for note in notes:
        pc = note % 12
        options_per_note.append({
            'note': note,
            'options': PITCH_SPELLINGS[pc]
        })
        
    # Generate an initial incorrect spelling
    while True:
        initial = []
        for note_opts in options_per_note:
            initial.append(random.choice(note_opts['options']))
            
        # Extract first letter of each
        letters = set(s[0] for s in initial)
        if len(letters) < 7:
            return options_per_note, initial
