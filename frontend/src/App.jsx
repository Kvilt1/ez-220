import { useState, useEffect } from 'react';
import NavBar from './components/NavBar';
import PracticeScreen from './screens/PracticeScreen';
import ChallengeSelectorScreen from './screens/ChallengeSelectorScreen';
import ChallengePlayingScreen from './screens/ChallengePlayingScreen';
import ChallengeSpellScreen from './screens/ChallengeSpellScreen';
import ChallengeCompleteScreen from './screens/ChallengeCompleteScreen';
import useSocket from './hooks/useSocket';
import socket from './socket';
import './styles/index.css';

/**
 * App — root component.
 * Manages top-level screen routing and challenge registry state.
 * Challenge data flows from server → challengeRegistry list,
 * which is passed down to selector and complete screens.
 *
 * Screens:
 *   practice            → PracticeScreen
 *   challenge-selector  → ChallengeSelectorScreen
 *   challenge-playing   → ChallengePlayingScreen (+ piano at bottom)
 *   challenge-complete  → ChallengeCompleteScreen
 */
export default function App() {
    const [screen, setScreen] = useState('practice');   // practice | challenge-selector | challenge-playing | challenge-complete
    const [navMode, setNavMode] = useState('practice'); // practice | challenges
    const [challenges, setChallenges] = useState([]);
    const [activeChallengeId, setActiveChallengeId] = useState(null);
    const [activeChallengeType, setActiveChallengeType] = useState('builder');
    const [completeData, setCompleteData] = useState(null);

    function changeScreen(newScreen, extraId = null) {
        setScreen(newScreen);
        const cid = extraId ?? activeChallengeId;
        const cfg = challenges.find(c => c.id === cid);
        socket.emit('screen_change', {
            screen: newScreen,
            active_challenge_id: cid,
            challenge_type: cfg?.type ?? null,
        });
    }

    useSocket({
        challenge_registry: (data) => setChallenges(data.challenges),
        challenge_complete: (data) => {
            setCompleteData(data);
            setScreen('challenge-complete');
            setNavMode('challenges');
        },
        screen_change: (data) => {
            setScreen(data.screen);
            setNavMode(data.screen === 'practice' ? 'practice' : 'challenges');
            if (data.active_challenge_id) {
                setActiveChallengeId(data.active_challenge_id);
                setActiveChallengeType(data.challenge_type ?? 'builder');
            } else if (data.screen === 'practice') {
                setActiveChallengeId(null);
            }
            if (data.screen === 'challenge-selector') {
                socket.emit('challenge_data');
            }
        },
    });

    function switchMode(mode) {
        setNavMode(mode);
        if (mode === 'practice') {
            if (activeChallengeId) {
                socket.emit('challenge_stop');
                setActiveChallengeId(null);
            }
            changeScreen('practice');
        } else {
            changeScreen('challenge-selector');
            socket.emit('challenge_data');
        }
    }

    function startChallenge(id) {
        const cfg = challenges.find(c => c.id === id);
        setActiveChallengeType(cfg?.type ?? 'builder');
        setActiveChallengeId(id);
        socket.emit('challenge_start', { challenge_id: id });
        changeScreen('challenge-playing', id);
    }

    function restartChallenge() {
        if (!activeChallengeId) return;
        socket.emit('challenge_stop');
        document.querySelectorAll('.challenge-correct').forEach(k => k.classList.remove('challenge-correct'));
        socket.emit('challenge_start', { challenge_id: activeChallengeId });
        changeScreen('challenge-playing');
    }

    function backToSelector() {
        if (activeChallengeId) {
            socket.emit('challenge_stop');
            setActiveChallengeId(null);
        }
        document.querySelectorAll('.challenge-correct').forEach(k => k.classList.remove('challenge-correct'));
        changeScreen('challenge-selector');
        socket.emit('challenge_data');
        setNavMode('challenges');
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
            <NavBar mode={navMode} onSwitch={switchMode} />

            {screen === 'practice' && <PracticeScreen />}

            {screen === 'challenge-selector' && (
                <ChallengeSelectorScreen challenges={challenges} onStart={startChallenge} />
            )}

            {screen === 'challenge-playing' && (
                activeChallengeType !== 'builder' ? (
                    <ChallengeSpellScreen
                        challengeId={activeChallengeId}
                        onRestart={restartChallenge}
                        onBack={backToSelector}
                    />
                ) : (
                    <ChallengePlayingScreen
                        challengeId={activeChallengeId}
                        onRestart={restartChallenge}
                        onBack={backToSelector}
                    />
                )
            )}

            {screen === 'challenge-complete' && (
                <ChallengeCompleteScreen
                    challengeRegistry={challenges}
                    completeData={completeData}
                    onPlayAgain={restartChallenge}
                    onBack={backToSelector}
                />
            )}
        </div>
    );
}
