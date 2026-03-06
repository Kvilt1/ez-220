import { useState, useEffect } from 'react';
import Piano from '../components/Piano';
import useSocket from '../hooks/useSocket';
import socket from '../socket';

const INITIAL_STATE = {
    current_root: 0,
    is_major: true,
    current_octave: 4,
    show_all_octaves: false,
    saved_root: 0,
    saved_is_major: true,
};

function updateLights(state) {
    socket.emit('scale_change', {
        root: state.current_root,
        is_major: state.is_major,
        octave: state.current_octave,
        show_all_octaves: state.show_all_octaves,
    });
}

export default function PracticeScreen() {
    const [scaleName, setScaleName] = useState('C Major');
    const [octaveInfo, setOctaveInfo] = useState({ octave: 4, allOctaves: false });
    const [chord, setChord] = useState('-');
    const stateRef = { current: { ...INITIAL_STATE } };

    // Stable ref for mutable state (avoids stale closure in keydown handler)
    const st = stateRef.current;

    useSocket({
        scale_update: (data) => {
            setScaleName(data.scale_name);
            document.querySelectorAll('.key').forEach(k => {
                k.classList.remove('lit');
                k.querySelector('.degree-label').innerText = '';
            });
            data.notes.forEach(({ note, degree }) => {
                const el = document.getElementById('note-' + note);
                if (el) {
                    el.classList.add('lit');
                    if (degree > 0) el.querySelector('.degree-label').innerText = degree;
                }
            });
        },
        physical_key: (data) => {
            const el = document.getElementById('note-' + data.note);
            if (el) el.classList.toggle('pressed', data.type === 'on');
        },
        chord_update: (data) => setChord(data.chord),
        connect: () => updateLights(st),
    });

    // Keyboard shortcuts
    useEffect(() => {
        const s = stateRef.current;
        function onKey(e) {
            let changed = false;
            let manual = false;
            switch (e.key) {
                case 'ArrowRight': s.current_root = (s.current_root + 1) % 12; manual = true; e.preventDefault(); break;
                case 'ArrowLeft': s.current_root = (s.current_root - 1 + 12) % 12; manual = true; e.preventDefault(); break;
                case 'ArrowUp': if (!s.is_major) { s.is_major = true; manual = true; } e.preventDefault(); break;
                case 'ArrowDown': if (s.is_major) { s.is_major = false; manual = true; } e.preventDefault(); break;
                case 'w': case 'W': if (s.current_octave < 7) { s.current_octave++; changed = true; } break;
                case 's': case 'S': if (s.current_octave > 1) { s.current_octave--; changed = true; } break;
                case 'a': case 'A': s.show_all_octaves = !s.show_all_octaves; changed = true; break;
                case 'r': case 'R':
                    if (s.is_major) { s.current_root = (s.current_root - 3 + 12) % 12; s.is_major = false; }
                    else { s.current_root = (s.current_root + 3) % 12; s.is_major = true; }
                    changed = true; break;
                case 'Escape':
                    s.current_root = s.saved_root; s.is_major = s.saved_is_major; changed = true; break;
                default: return;
            }
            if (manual) { s.saved_root = s.current_root; s.saved_is_major = s.is_major; changed = true; }
            if (changed) {
                setOctaveInfo({ octave: s.current_octave, allOctaves: s.show_all_octaves });
                updateLights(s);
            }
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 0' }}>
            <div style={{ textAlign: 'center', marginBottom: 16, padding: '0 16px', width: '100%', maxWidth: 896 }}>
                <h1 className="text-gradient" style={{ fontSize: 'clamp(2.5rem,6vw,3.75rem)', fontWeight: 800, marginBottom: 16 }}>
                    {scaleName}
                </h1>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 300, color: 'var(--text-muted)' }}>
                    Octave: {octaveInfo.octave}{' '}
                    <span style={{ color: 'var(--text-dim)' }}>({octaveInfo.allOctaves ? 'ALL Octaves' : 'Single Octave'})</span>
                </h2>

                <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>
                        Currently Playing Chord
                    </span>
                    <div style={{
                        padding: '16px 24px', background: '#0f172a', border: '2px solid #1e293b',
                        borderRadius: 12, fontSize: '1.875rem', fontWeight: 800, color: '#f87171',
                        boxShadow: '0 0 20px rgba(239,68,68,0.15)', minWidth: 250, minHeight: 75,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s',
                    }}>
                        {chord}
                    </div>
                </div>
            </div>

            <Piano />

            {/* Keyboard shortcut reference */}
            <div style={{
                marginTop: 48, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px,1fr))',
                gap: 16, background: 'rgba(30,41,59,0.5)', padding: '24px 32px', borderRadius: 16,
                border: '1px solid rgba(51,65,85,0.5)', backdropFilter: 'blur(8px)',
                width: '100%', maxWidth: 700, margin: '48px 24px 0',
            }}>
                {[
                    [['←', '→'], 'Shift Root'],
                    [['↑', '↓'], 'Major/Minor'],
                    [['W', 'S'], 'Octave Up/Down'],
                    [['A'], 'Toggle All Octaves'],
                    [['R'], 'Toggle Relative'],
                    [['Esc'], 'Reset to Anchor'],
                ].map(([keys, label]) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)', gap: 8 }}>
                        <div style={{ width: 80, display: 'flex', gap: 6, flexShrink: 0 }}>
                            {keys.map(k => <span key={k} className="kbd">{k}</span>)}
                        </div>
                        <span>{label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
