export default function NavBar({ mode, onSwitch }) {
    return (
        <nav style={{
            width: '100%', display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', padding: '12px 24px',
            background: 'rgba(15,23,42,0.8)', borderBottom: '1px solid #1e293b',
            backdropFilter: 'blur(8px)', position: 'sticky', top: 0, zIndex: 50,
        }}>
            <span className="text-gradient" style={{ fontWeight: 800, fontSize: '1.125rem' }}>EZ Piano</span>
            <div style={{ display: 'flex', gap: 8 }}>
                <button className={`nav-tab${mode === 'practice' ? ' active' : ''}`} onClick={() => onSwitch('practice')}>
                    Practice
                </button>
                <button className={`nav-tab${mode === 'challenges' ? ' active' : ''}`} onClick={() => onSwitch('challenges')}>
                    Challenges
                </button>
            </div>
        </nav>
    );
}
