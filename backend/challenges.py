import random

_CHALLENGES = [
    {
        "id": "formula-builder-major",
        "name": "Formula Builder",
        "description": "Build all 12 major scales from memory. Root note lights red as your anchor.",
        "rounds": 12,
        "get_roots": lambda: random.sample(range(12), 12),
        "is_major": True,
        "octave": 4,
        "type": "builder",
    },
    {
        "id": "spell-the-scale",
        "name": "Spell the Scale",
        "description": "Alternates between spelling the scale (even rounds) and finding a scale degree by ear (odd rounds).",
        "rounds": 12,
        "get_roots": lambda: random.sample(range(12), 12),
        "is_major": True,
        "octave": 4,
        "type": "mixed",
    }
]


def get_all_challenges():
    return _CHALLENGES


def get_challenge_by_id(challenge_id):
    for c in _CHALLENGES:
        if c["id"] == challenge_id:
            return c
    return None
