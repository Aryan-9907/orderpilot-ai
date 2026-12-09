import { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, LogIn, Mail, Play, Shield } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [createAccount, setCreateAccount] = useState(false);
  const {
    loginWithGoogle,
    loginWithEmail,
    authError,
    authLoading,
    isFirebaseConfigured,
    enterDemoMode,
    setRoute,
  } = useStore();

  const submitEmail = async (event) => {
    event.preventDefault();
    await loginWithEmail(email.trim(), password, createAccount);
  };

  return (
    <main className="ws-main" style={{ display: 'grid', placeItems: 'center', minHeight: 'calc(100vh - 68px)', paddingTop: 32 }}>
      <div className="card md" style={{ width: 'min(480px, 100%)', padding: 28 }}>
        <button
          type="button"
          onClick={() => setRoute('landing')}
          className="btn sm"
          style={{ marginBottom: 18 }}
        >
          <ArrowLeft className="i" style={{ width: 15, height: 15 }} aria-hidden="true" />
          Back to Home
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--logo) center/78% no-repeat, var(--surf2)',
              border: '1px solid var(--line)',
              flex: 'none',
            }}
            aria-hidden="true"
          />
          <div>
            <h1 style={{ fontSize: 24, margin: 0, letterSpacing: '-0.03em', lineHeight: 1.15 }}>
              Sign in to your <span className="serif grad" style={{ fontSize: '1.15em' }}>workspace.</span>
            </h1>
          </div>
        </div>

        <p style={{ color: 'var(--mute)', fontSize: 14.5, margin: '8px 0 18px' }}>
          Sign in with Google or email to save your own products, orders, customer conversations,
          and discount rules in Firebase Realtime Database.
        </p>

        <div
          style={{
            border: '1px solid var(--line)',
            borderRadius: 14,
            background: 'var(--bg)',
            padding: 14,
            display: 'grid',
            gap: 10,
            fontSize: 13.5,
            color: 'var(--mute)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Shield className="i" style={{ color: 'var(--acc)' }} aria-hidden="true" />
            <span>Each signed-in account gets an isolated seller store in Realtime Database.</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 className="i" style={{ color: 'var(--ok)' }} aria-hidden="true" />
            <span>New seller workspaces start empty, ready for your own products and offers.</span>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <div
            role="status"
            style={{
              marginTop: 16,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              borderRadius: 12,
              border: '1px solid color-mix(in srgb, var(--warn) 35%, var(--line))',
              background: 'color-mix(in srgb, var(--warn) 10%, transparent)',
              padding: 12,
              fontSize: 13,
              color: 'var(--warn)',
            }}
          >
            <AlertCircle className="i" style={{ marginTop: 2 }} aria-hidden="true" />
            <div>
              <b>Firebase config not detected in .env yet</b>
              <p style={{ margin: '4px 0 0', color: 'var(--text)', opacity: 0.85 }}>
                Add your <code>VITE_FIREBASE_*</code> variables to enable Google and email sign-in,
                or explore the complete pre-filled store right now in Demo Mode.
              </p>
            </div>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            style={{
              marginTop: 14,
              borderRadius: 12,
              border: '1px solid color-mix(in srgb, var(--bad) 40%, var(--line))',
              background: 'color-mix(in srgb, var(--bad) 10%, transparent)',
              padding: 12,
              fontSize: 13,
              color: 'var(--bad)',
            }}
          >
            {authError}
          </div>
        )}

        <form onSubmit={submitEmail} style={{ marginTop: 20, display: 'grid', gap: 10 }}>
          <label htmlFor="seller-email" className="ws-label">Email</label>
          <input
            id="seller-email"
            className="ws-input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={!isFirebaseConfigured || authLoading}
          />
          <label htmlFor="seller-password" className="ws-label">Password</label>
          <input
            id="seller-password"
            className="ws-input"
            type="password"
            autoComplete={createAccount ? 'new-password' : 'current-password'}
            minLength={6}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={!isFirebaseConfigured || authLoading}
          />
          <button
            type="submit"
            disabled={!isFirebaseConfigured || authLoading}
            className="btn p"
            style={{ width: '100%' }}
          >
            <Mail className="i" aria-hidden="true" />
            {createAccount ? 'Create account with email' : 'Continue with email'}
          </button>
          <p style={{ margin: 0, textAlign: 'center', color: 'var(--mute)', fontSize: 13 }}>
            {createAccount ? 'Already have an account?' : 'New to OrderPilot?'}{' '}
            <button
              type="button"
              className="link-btn"
              onClick={() => setCreateAccount((value) => !value)}
            >
              {createAccount ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>

        <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
          <button
            type="button"
            disabled={!isFirebaseConfigured || authLoading}
            onClick={loginWithGoogle}
            className="btn p"
            style={{ width: '100%' }}
          >
            <LogIn className="i" aria-hidden="true" />
            {authLoading ? 'Checking Session…' : 'Continue with Google'}
          </button>

          <button
            type="button"
            onClick={() => enterDemoMode('overview')}
            className="btn"
            style={{ width: '100%' }}
          >
            <Play className="i" style={{ color: 'var(--ok)' }} aria-hidden="true" />
            Try Instant Demo Store (No Login Needed)
          </button>
        </div>
      </div>
    </main>
  );
}
