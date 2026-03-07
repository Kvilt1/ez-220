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
    const [completeData, setCompleteData] = useState(null);

    useSocket({
        challenge_registry: (data) => setChallenges(data.challenges),
        challenge_complete: (data) => { setCompleteData(data); setScreen('challenge-complete'); },
    });

    function switchMode(mode) {
        setNavMode(mode);
        if (mode === 'practice') {
            if (activeChallengeId) {
                socket.emit('challenge_stop');
                setActiveChallengeId(null);
            }
            setScreen('practice');
        } else {
            setScreen('challenge-selector');
            socket.emit('challenge_data');
        }
    }

    function startChallenge(id) {
        setActiveChallengeId(id);
        socket.emit('challenge_start', { challenge_id: id });
        setScreen('challenge-playing');
    }

    function restartChallenge() {
        if (!activeChallengeId) return;
        socket.emit('challenge_stop');
        document.querySelectorAll('.challenge-correct').forEach(k => k.classList.remove('challenge-correct'));
        socket.emit('challenge_start', { challenge_id: activeChallengeId });
        setScreen('challenge-playing');
    }

    function backToSelector() {
        if (activeChallengeId) {
            socket.emit('challenge_stop');
            setActiveChallengeId(null);
        }
        document.querySelectorAll('.challenge-correct').forEach(k => k.classList.remove('challenge-correct'));
        setScreen('challenge-selector');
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
                activeChallengeId === 'spell-the-scale' ? (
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
