import { NavLink, Outlet, useNavigate } from 'react-router-dom'

const ChatIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 9 9 0 0 1-3.6-.7L4 21l1.4-4a8.2 8.2 0 0 1-1.4-4.6A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const HistoryIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" strokeLinecap="round" />
    <circle cx="16" cy="7" r="2.2" />
    <circle cx="8" cy="17" r="2.2" />
  </svg>
)

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 5v14M5 12h14" strokeLinecap="round" />
  </svg>
)

const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'nav-link active' : 'nav-link')
const bottomClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'bottom-link active' : 'bottom-link')

export default function Layout() {
  const navigate = useNavigate()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">D</span>
          <div className="brand-text">
            <span className="brand-name">DevAssist</span>
            <span className="brand-sub">Coding &amp; QA</span>
          </div>
        </div>

        <button type="button" className="button primary new-chat" onClick={() => navigate('/chat')}>
          <PlusIcon />
          New chat
        </button>

        <nav className="nav" aria-label="Primary">
          <NavLink to="/chat" className={navClass}>
            <ChatIcon />
            <span>Chat</span>
          </NavLink>
          <NavLink to="/history" className={navClass}>
            <HistoryIcon />
            <span>History</span>
          </NavLink>
          <NavLink to="/settings" className={navClass}>
            <SettingsIcon />
            <span>Settings</span>
          </NavLink>
        </nav>

        <p className="sidebar-foot">Sessions are stored locally in this app.</p>
      </aside>

      <header className="mobile-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">D</span>
          <span className="brand-name">DevAssist</span>
        </div>
        <button type="button" className="button primary small" onClick={() => navigate('/chat')}>
          <PlusIcon />
          New
        </button>
      </header>

      <main className="main">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Primary">
        <NavLink to="/chat" className={bottomClass}>
          <ChatIcon />
          <span>Chat</span>
        </NavLink>
        <NavLink to="/history" className={bottomClass}>
          <HistoryIcon />
          <span>History</span>
        </NavLink>
        <NavLink to="/settings" className={bottomClass}>
          <SettingsIcon />
          <span>Settings</span>
        </NavLink>
      </nav>
    </div>
  )
}
