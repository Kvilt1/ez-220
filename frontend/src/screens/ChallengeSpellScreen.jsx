import { useState, useRef, useEffect } from 'react';
import Piano from '../components/Piano';
import ProgressDots from '../components/ProgressDots';
import FeedbackFlash from '../components/FeedbackFlash';
import useSocket from '../hooks/useSocket';
import socket from '../socket';
import { formatTime } from '../utils/grading';

export default function ChallengeSpellScreen({ challengeId, onRestart, onBack }) {
    const [promptText, setPromptText] = useState('');
    const [dots, setDots] = useState({ total: 0, currentIdx: 0, filledCount: 0 });
    const [timerText, setTimerText] = useState('0:00.0');
    const [timerVisible, setTimerVisible] = useState(true);
    const [accuracy, setAccuracy] = useState('100%');
    const [accuracyVisible, setAccuracyVisible] = useState(true);
    const [feedback, setFeedback] = useState(null);
    const [spellings, setSpellings] = useState([]);
    const [roundType, setRoundType] = useState('spelling');
    const [degreeText, setDegreeText] = useState('');
    const roundTypeRef = useRef('spelling');

    const timerRef = useRef(null);
    const startMsRef = useRef(0);
    const wrongRef = useRef(0);
    const totalRef = useRef(0);

    function startTimer() {
        stopTimer();
        startMsRef.current = Date.now();
        setTimerVisible(true);
        timerRef.current = setInterval(() => {
            const elapsed = (Date.now() - startMsRef.current) / 1000;
            setTimerText(formatTime(elapsed));
        }, 100);
    }

    function stopTimer() {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    }

    function updateAccuracy() {
        const t = totalRef.current;
        const w = wrongRef.current;
        const pct = t > 0 ? Math.round((t - w) / t * 100) : 100;
        setAccuracy(pct + '%');
    }

    useEffect(() => () => stopTimer(), []);

    useSocket({
        challenge_prompt: (data) => {
            if (data.round_idx === 0) {
                stopTimer();
                wrongRef.current = 0;
                totalRef.current = 0;
                setAccuracy('100%');
                startTimer();
            }
            setDots({ total: data.total_rounds, currentIdx: data.round_idx, filledCount: data.round_idx });
            setFeedback(null);
            updateAccuracy();

            if (data.type === 'spelling') {
                setRoundType('spelling');
                roundTypeRef.current = 'spelling';
                setPromptText('Spell ' + data.scale_name);
                const newSpellings = data.spell_options.map((opt, i) => {
                    const initialStr = data.initial_spellings[i];
                    const currentIndex = opt.options.indexOf(initialStr);
                    return {
                        note: opt.note,
                        options: opt.options,
                        currentIndex: currentIndex >= 0 ? currentIndex : 0
                    };
                });
                setSpellings(newSpellings);
            } else if (data.type === 'degree_finder') {
                setRoundType('degree_finder');
                roundTypeRef.current = 'degree_finder';
                setDegreeText(data.degree_name);
                setPromptText('Find the ' + data.degree_name + ' of ' + data.scale_name);
                setSpellings([]);
            }
        },
        physical_key: (data) => {
            if (data.type !== 'on') return;
            // Spelling-only interactions
            if (roundTypeRef.current !== 'spelling') return;

            if (data.note === 38) {
                setSpellings(currentSpellings => {
                    const letters = new Set();
                    for (const sp of currentSpellings) {
                        const word = sp.options[sp.currentIndex];
                        letters.add(word[0]);
                    }
                    if (letters.size === 7) {
                        socket.emit('spell_submit_result', { correct: true });
                    } else {
                        socket.emit('spell_submit_result', { correct: false });
                    }
                    return currentSpellings;
                });
                return;
            }

            setSpellings(currentSpellings => {
                let changed = false;
                const next = currentSpellings.map(sp => {
                    if ((sp.note % 12) === (data.note % 12)) {
                        changed = true;
                        return { ...sp, currentIndex: (sp.currentIndex + 1) % sp.options.length };
                    }
                    return sp;
                });
                return changed ? next : currentSpellings;
            });
        },
        challenge_note_correct: () => {
            totalRef.current++;
            setFeedback({ text: '✓', color: '#4ade80' });
            updateAccuracy();
        },
        challenge_note_incorrect: () => {
            totalRef.current++;
            wrongRef.current++;
            setFeedback({ text: '✗', color: '#f87171' });
            updateAccuracy();
        },
        challenge_scale_complete: (data) => {
            setDots(prev => ({ ...prev, filledCount: data.round_idx + 1, currentIdx: data.round_idx + 1 }));
        },
    });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 24px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: 576, marginBottom: 40 }}>
                <button onClick={onRestart} style={btnStyle}>Restart</button>
                <button onClick={onBack} style={btnStyle}>Back</button>
            </div>

            <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 12 }}>
                    {roundType === 'spelling' ? 'Ensure every letter A-G is used exactly once' : 'Press the correct key on the keyboard'}
                </p>
                <h1 className="text-gradient" style={{ fontSize: 'clamp(2.5rem,6vw,3.75rem)', fontWeight: 800 }}>
                    {promptText}
                </h1>
            </div>

            {roundType === 'spelling' && (
                <>
                    <div style={{ display: 'flex', gap: 16, marginBottom: 40, flexWrap: 'wrap', justifyContent: 'center' }}>
                        {spellings.map((sp, idx) => {
                            const word = sp.options[sp.currentIndex];
                            return (
                                <div key={idx} style={{
                                    width: 80, height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    background: '#0f172a', border: '2px solid #334155', borderRadius: 16,
                                    fontSize: '2.5rem', fontWeight: 800, color: '#f8fafc',
                                    boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
                                    cursor: 'pointer', transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                                    userSelect: 'none'
                                }}
                                    onMouseDown={(e) => {
                                        e.currentTarget.style.transform = 'scale(0.95)';
                                        e.currentTarget.style.borderColor = 'var(--primary)';
                                        e.currentTarget.style.color = 'var(--primary)';
                                    }}
                                    onMouseUp={(e) => {
                                        e.currentTarget.style.transform = 'scale(1)';
                                        e.currentTarget.style.borderColor = '#334155';
                                        e.currentTarget.style.color = '#f8fafc';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.transform = 'scale(1)';
                                        e.currentTarget.style.borderColor = '#334155';
                                        e.currentTarget.style.color = '#f8fafc';
                                    }}
                                    onClick={() => {
                                        setSpellings(prev => prev.map((s, i) => i === idx ? { ...s, currentIndex: (s.currentIndex + 1) % s.options.length } : s));
                                    }}>
                                    {word}
                                </div>
                            );
                        })}
                    </div>

                    <div style={{ marginBottom: 40 }}>
                        <button style={{
                            padding: '12px 32px', fontSize: '1.25rem', fontWeight: 800,
                            borderRadius: 12, border: 'none', background: 'var(--primary)', color: '#fff',
                            cursor: 'pointer', boxShadow: '0 4px 20px rgba(139, 92, 246, 0.4)',
                            transition: 'all 0.2s'
                        }}
                            onMouseDown={e => e.currentTarget.style.transform = 'scale(0.95)'}
                            onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
                            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                            onClick={() => {
                                const letters = new Set();
                                for (const sp of spellings) {
                                    const word = sp.options[sp.currentIndex];
                                    letters.add(word[0]);
                                }
                                socket.emit('spell_submit_result', { correct: letters.size === 7 });
                            }}>
                            Submit (Press Lowest D to Check)
                        </button>
                    </div>
                </>
            )}

            <div style={{ marginBottom: 40 }}>
                <ProgressDots total={dots.total} currentIdx={dots.currentIdx} filledCount={dots.filledCount} />
            </div>

            <div style={{ display: 'flex', gap: 48, marginBottom: 32 }}>
                <div style={{ textAlign: 'center' }}>
                    <p style={{ color: 'var(--text-dim)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Time</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', visibility: timerVisible ? 'visible' : 'hidden' }}>{timerText}</p>
                </div>
                <div style={{ textAlign: 'center' }}>
                    <p style={{ color: 'var(--text-dim)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Accuracy</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', visibility: accuracyVisible ? 'visible' : 'hidden' }}>{accuracy}</p>
                </div>
            </div>

            <FeedbackFlash feedback={feedback} />

            <Piano />
        </div>
    );
}

const btnStyle = {
    padding: '8px 16px', borderRadius: 8, background: 'var(--bg-surface)',
    color: 'var(--text-muted)', border: 'none', cursor: 'pointer',
    fontWeight: 600, fontSize: '0.875rem', transition: 'all 0.15s',
};
