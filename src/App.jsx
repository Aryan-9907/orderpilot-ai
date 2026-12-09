import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { StoreProvider, useStore } from './context/StoreContext';
import Navbar from './components/Navbar';
import { useDialogAccessibility } from './hooks/useDialogAccessibility';
import './styles/workspace.css';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
const WhatsAppAlertsPage = lazy(() => import('./pages/WhatsAppAlertsPage'));
const ProductsPage = lazy(() => import('./pages/ProductsPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const InsightsPage = lazy(() => import('./pages/InsightsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const DiscountsPage = lazy(() => import('./pages/DiscountsPage'));
const AssistantPage = lazy(() => import('./pages/AssistantPage'));

function PageLoading({ label = 'Loading workspace' }) {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="loading-dot" aria-hidden="true" />
      {label}…
    </div>
  );
}

const VIEW_META = {
  overview: ['Overview', 'Your business at a glance'],
  inbox: ['Customer Inbox', 'AI handles it, you stay in control'],
  products: ['Products', 'The catalogue your AI sells from'],
  orders: ['Orders', 'Created by the order agent or by you'],
  whatsapp: ['Notifications & WhatsApp Alerts', 'Things that need your attention'],
  insights: ['Insights', 'Calculated from your real activity'],
  discounts: ['Discounts', 'Seller-managed offers available to the AI'],
  settings: ['Settings', 'Business rules and AI behaviour'],
  assistant: ['AI Assistant', 'Ask Gemini about your store and inspect agent activity'],
};

function getSyncStatusTone(status) {
  if (status === 'Realtime Database Synced') return 'ok';
  if (status === 'Save Failed') return 'bad';
  if (
    ['Demo Mode', 'Saving...', 'Syncing Realtime Database...', 'Saving local changes...'].includes(status)
  ) {
    return 'info';
  }
  return 'warn';
}

function AppShell() {
  const {
    route,
    activeTab,
    mode,
    storeData,
    syncStatus,
    resetDemoData,
    toast,
  } = useStore();
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const resetDialogRef = useRef(null);
  useDialogAccessibility({
    open: resetModalOpen,
    dialogRef: resetDialogRef,
    onClose: () => setResetModalOpen(false),
  });
  const syncStatusTone = getSyncStatusTone(syncStatus);
  useEffect(() => {
    if (route === 'workspace') {
      window.scrollTo(0, 0);
    }
    return undefined;
  }, [activeTab, route]);

  const renderWorkspacePage = () => {
    switch (activeTab) {
      case 'inbox':
        return <InboxPage />;
      case 'whatsapp':
        return <WhatsAppAlertsPage />;
      case 'products':
        return <ProductsPage />;
      case 'orders':
        return <OrdersPage />;
      case 'insights':
        return <InsightsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'discounts':
        return <DiscountsPage />;
      case 'assistant':
        return <AssistantPage />;
      case 'overview':
      default:
        return <OverviewPage />;
    }
  };

  if (route === 'landing') {
    return (
      <Suspense fallback={<PageLoading label="Loading OrderPilot" />}>
        <LandingPage />
      </Suspense>
    );
  }

  const [title, subtitle] = VIEW_META[activeTab] || VIEW_META.overview;

  return (
    <div className="ws-root">
      <Navbar />

      {route === 'login' && (
        <Suspense fallback={<PageLoading label="Loading sign in" />}>
          <LoginPage />
        </Suspense>
      )}

      {route === 'workspace' && (
        <main className="ws-main">
          <div className="top">
            <h1 key={activeTab}>
              {title}
              <small>{subtitle}</small>
            </h1>
            <div className="top-actions">
              <span className="bd info">{storeData.settings.storeName}</span>
              <span className={`bd ${syncStatusTone}`}>{syncStatus}</span>
            </div>
          </div>

          <div className="view" tabIndex={-1}>
            <Suspense fallback={<PageLoading />}>{renderWorkspacePage()}</Suspense>
          </div>

          <p className="demo">
            <span>
              {mode === 'demo'
                ? `${storeData.settings.storeName} sample data, saved in this browser`
                : `Connected to Realtime Database · ${storeData.settings.storeName}`}
            </span>
            {mode === 'demo' && (
              <button
                type="button"
                className="btn sm"
                onClick={() => setResetModalOpen(true)}
              >
                Reset demo data
              </button>
            )}
          </p>
        </main>
      )}

      {resetModalOpen && (
        <div
          className="ov"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetModalOpen(false);
          }}
        >
          <div
            ref={resetDialogRef}
            className="card md"
            role="alertdialog"
            aria-modal="true"
            aria-label="Reset demo data"
            tabIndex={-1}
          >
            <h2>Reset demo data?</h2>
            <p style={{ color: 'var(--mute)', margin: '0 0 16px' }}>
              This restores the original sample products, orders, WhatsApp alerts, and chats.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setResetModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn p"
                onClick={() => {
                  resetDemoData();
                  setResetModalOpen(false);
                }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="tt" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              className="btn sm p"
              onClick={() => {
                toast.onAction();
              }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ThemeProvider>
  );
}
