import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  BarChart3,
  Bell,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Package,
  Percent,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  Terminal,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useStore } from '../context/StoreContext';

const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'inbox', label: 'Inbox', icon: MessageCircle, badgeKey: 'chats' },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'whatsapp', label: 'Alerts', icon: Bell, badgeKey: 'alerts' },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'discounts', label: 'Discounts', icon: Percent },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
];

export default function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const {
    route,
    setRoute,
    activeTab,
    setActiveTab,
    user,
    mode,
    logout,
    showLogsPanel,
    setShowLogsPanel,
    storeData,
    unreadAlertsCount,
    unreadChatsCount,
  } = useStore();

  const headerRef = useRef(null);
  const indRef = useRef(null);
  const linkRefs = useRef({});

  const placeIndicator = () => {
    const activeEl = linkRefs.current[activeTab];
    const indEl = indRef.current;
    if (!activeEl || !indEl) return;
    const setPos = () => {
      indEl.style.transform = `translateX(${activeEl.offsetLeft}px) scaleX(${activeEl.offsetWidth / 100})`;
    };
    if (!indEl.classList.contains('rd')) {
      indEl.style.transition = 'none';
      setPos();
      void indEl.offsetWidth;
      indEl.style.transition = '';
      indEl.classList.add('rd');
    } else {
      setPos();
    }
  };

  useLayoutEffect(() => {
    if (route === 'workspace') {
      placeIndicator();
    }
  }, [activeTab, route, unreadChatsCount, unreadAlertsCount]);

  useEffect(() => {
    const onResize = () => placeIndicator();
    const onScroll = () => {
      if (headerRef.current) {
        headerRef.current.classList.toggle('sc', window.scrollY > 6);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(placeIndicator);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
    };
  }, [activeTab]);

  return (
    <header className="tn" ref={headerRef}>
      <div className="tni">
        <button
          type="button"
          className="ws-logo"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', '#');
            }
            setRoute('landing');
          }}
          aria-label="Go to OrderPilot AI home page"
        >
          <span className="mark" role="img" aria-label="OrderPilot AI logo" />
          <span>OrderPilot AI</span>
        </button>

        {route === 'workspace' ? (
          <nav aria-label="Workspace sections">
            <div className="nls">
              <span className="ind" ref={indRef} aria-hidden="true" />
              {WORKSPACE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const count =
                  tab.badgeKey === 'alerts'
                    ? unreadAlertsCount
                    : tab.badgeKey === 'chats'
                      ? unreadChatsCount
                      : 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    ref={(el) => {
                      linkRefs.current[tab.id] = el;
                    }}
                    className="nl"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActiveTab(tab.id);
                    }}
                  >
                    <Icon className="i" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {count > 0 && <span className="n">{count}</span>}
                  </button>
                );
              })}
            </div>
          </nav>
        ) : (
          <div style={{ flex: 1 }} />
        )}

        <div className="tact">
          {route === 'workspace' && (
            <>
              <button
                type="button"
                onClick={() => setShowLogsPanel((prev) => !prev)}
                aria-expanded={showLogsPanel}
                className={`btn sm ${showLogsPanel ? 'p' : ''}`}
                title="Toggle AI execution logs"
              >
                <Terminal className="i" style={{ width: 15, height: 15 }} aria-hidden="true" />
                <span className="hidden sm:inline">Show Logs</span>
                <span
                  className="bd info"
                  style={
                    showLogsPanel
                      ? { background: 'rgba(255,255,255,.22)', color: '#fff', padding: '1px 7px' }
                      : { padding: '1px 7px' }
                  }
                >
                  {storeData.agentLogs.length}
                </span>
              </button>

              <button
                type="button"
                className="ib"
                onClick={() => setActiveTab('whatsapp')}
                aria-label="Open WhatsApp notifications"
                title="WhatsApp Seller Alerts"
              >
                <Bell className="i" aria-hidden="true" />
                {unreadAlertsCount > 0 && <span className="n">{unreadAlertsCount}</span>}
              </button>
            </>
          )}

          {user && mode === 'seller' ? (
            <button
              type="button"
              className="btn sm"
              onClick={logout}
              title={`Signed in as ${user.email || 'Seller'} — click to sign out`}
            >
              <LogOut className="i" style={{ width: 15, height: 15 }} aria-hidden="true" />
              <span className="hidden sm:inline">
                {user.displayName?.split(' ')[0] || 'Sign out'}
              </span>
            </button>
          ) : (
            route === 'workspace' && (
              <button
                type="button"
                className="btn sm"
                onClick={() => setRoute('login')}
                title="Sign in with Google to save to Firestore"
              >
                <LogIn className="i" style={{ width: 15, height: 15 }} aria-hidden="true" />
                <span className="hidden sm:inline">Login</span>
              </button>
            )
          )}

          <button
            type="button"
            className="ib"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-pressed={theme === 'dark'}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun className="i" aria-hidden="true" />
            ) : (
              <Moon className="i" aria-hidden="true" />
            )}
          </button>

        </div>
      </div>
    </header>
  );
}
