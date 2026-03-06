CHORD_ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]

# Map frozensets of intervals (mod 12) to standard chord suffixes.
# Frozenset is used because the order in which notes are pressed doesn't matter.
CHORD_PATTERNS = {
    # Triads
    frozenset([0, 4, 7]): "",         # Major
    frozenset([0, 3, 7]): "m",        # Minor
    frozenset([0, 3, 6]): "dim",      # Diminished
    frozenset([0, 4, 8]): "aug",      # Augmented

    # Suspended
    frozenset([0, 2, 7]): "sus2",
    frozenset([0, 5, 7]): "sus4",
    frozenset([0, 2, 5, 7]): "sus2sus4",

    # Sixths
    frozenset([0, 4, 7, 9]): "6",
    frozenset([0, 3, 7, 9]): "m6",

    # Sevenths
    frozenset([0, 4, 7, 11]): "maj7",
    frozenset([0, 3, 7, 10]): "m7",
    frozenset([0, 4, 7, 10]): "7",        # Dominant 7
    frozenset([0, 3, 6, 10]): "m7b5",     # Half-diminished
    frozenset([0, 3, 6, 9]): "dim7",      # Fully diminished 7
    frozenset([0, 4, 8, 10]): "aug7",     # Augmented 7
    frozenset([0, 3, 7, 11]): "m(maj7)",  # Minor major 7
    frozenset([0, 4, 7, 10, 1]): "7b9",   # Dom 7 flat 9
    frozenset([0, 4, 7, 10, 3]): "7#9",   # Dom 7 sharp 9

    # Ninths (interval 2 is the 9th dropped down an octave)
    frozenset([0, 2, 4, 7]): "add9",
    frozenset([0, 2, 3, 7]): "m(add9)",
    frozenset([0, 2, 4, 7, 10]): "9",
    frozenset([0, 2, 3, 7, 10]): "m9",
    frozenset([0, 2, 4, 7, 11]): "maj9",

    # Omitted 5ths (keyboard players often drop the 5th in complex chords)
    frozenset([0, 4, 10]): "7",           # Dom 7 (no 5)
    frozenset([0, 3, 10]): "m7",          # Min 7 (no 5)
    frozenset([0, 4, 11]): "maj7",        # Maj 7 (no 5)
    frozenset([0, 2, 4, 10]): "9",        # Dom 9 (no 5)
    frozenset([0, 2, 3, 10]): "m9",       # Min 9 (no 5)
    frozenset([0, 2, 4, 11]): "maj9",     # Maj 9 (no 5)

    # Power chords
    frozenset([0, 7]): "5"
}


def identify_chord(active_notes_list):
    """Algorithmic chord detection based on interval sets and bass notes."""
    if len(active_notes_list) < 2:
        return "-"

    # 1. Identify the true lowest note (determines inversions/slash chords)
    lowest_note = min(active_notes_list)
    bass_pc = lowest_note % 12

    # 2. Reduce all played notes to a single octave (0-11) to find the intervals
    pcs = set(n % 12 for n in active_notes_list)

    best_match = None

    # 3. Test every note in the western scale to see if it acts as the Root
    for test_root in range(12):
        intervals = frozenset((pc - test_root) % 12 for pc in pcs)

        if intervals in CHORD_PATTERNS:
            suffix = CHORD_PATTERNS[intervals]
            chord_name = f"{CHORD_ROOTS[test_root]}{suffix}"

            # If the lowest physical note is NOT the mathematical root, it's an inversion
            if bass_pc != test_root:
                chord_name += f"/{CHORD_ROOTS[bass_pc]}"

            # Root-position chord takes absolute priority
            if test_root == bass_pc:
                return chord_name
            else:
                best_match = chord_name

    # 4. Return the best found match, or fallback if the cluster is unrecognizable
    return best_match or "Unknown"
