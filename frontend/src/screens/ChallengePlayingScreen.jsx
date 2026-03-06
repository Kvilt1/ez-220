import { useState, useRef, useEffect } from 'react';
import Piano from '../components/Piano';
import ProgressDots from '../components/ProgressDots';
import FeedbackFlash from '../components/FeedbackFlash';
import useSocket from '../hooks/useSocket';
import socket from '../socket';
import { formatTime } from '../utils/grading';

export default function ChallengePlayingScreen({ challengeId, onRestart, onBack }) {
    const [promptText, setPromptText] = useState('');
    const [dots, setDots] = useState({ total: 0, currentIdx: 0, filledCount: 0 });
    const [timerText, setTimerText] = useState('0:00.0');
    const [timerVisible, setTimerVisible] = useState(false);
    const [accuracy, setAccuracy] = useState('100%');
    const [accuracyVisible, setAccuracyVisible] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const timerRef = useRef(null);
    const startMsRef = useRef(0);
    const wrongRef = useRef(0);
    const totalRef = useRef(0);

    function startTimer() {
        stopTimer();
        startMsRef.current = Date.now();
        setTimerVisible(false);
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

    function clearChallengeCorrect() {
        document.querySelectorAll('.challenge-correct').forEach(k => k.classList.remove('challenge-correct'));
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
            setPromptText('Build ' + data.scale_name);
            setDots({ total: data.total_rounds, currentIdx: data.round_idx, filledCount: data.round_idx });
            clearChallengeCorrect();
            setFeedback(null);
            updateAccuracy();
        },
        challenge_note_correct: (data) => {
            totalRef.current++;
            const el = document.getElementById('note-' + data.note);
            if (el) el.classList.add('challenge-correct');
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
            {/* Top bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: 576, marginBottom: 40 }}>
                <button onClick={onRestart} style={btnStyle}>Restart</button>
                <button onClick={onBack} style={btnStyle}>Back</button>
            </div>

            {/* Prompt */}
            <div style={{ textAlign: 'center', marginBottom: 40 }}>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 12 }}>
                    Build the Scale
                </p>
                <h1 className="text-gradient" style={{ fontSize: 'clamp(2.5rem,6vw,3.75rem)', fontWeight: 800 }}>
                    {promptText}
                </h1>
            </div>

            {/* Progress dots */}
            <div style={{ marginBottom: 40 }}>
                <ProgressDots total={dots.total} currentIdx={dots.currentIdx} filledCount={dots.filledCount} />
            </div>

            {/* Stats */}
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
