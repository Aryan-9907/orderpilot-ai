import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { isFirebaseConfigured } from '../firebase/env';
import {
  createEmptySellerState,
  DEFAULT_STORE_SETTINGS,
  INITIAL_AGENT_LOGS,
  INITIAL_CONVERSATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_WHATSAPP_ALERTS,
} from '../data/demoSeed';

const StoreContext = createContext(null);
const DEMO_STORAGE_KEY = 'orderpilot_demo_store_v1';
const DEMO_DATA_VERSION = 2;

const TAB_TO_HASH = {
  overview: 'overview',
  inbox: 'inbox',
  products: 'products',
  orders: 'orders',
  whatsapp: 'notifications',
  insights: 'insights',
  discounts: 'discounts',
  settings: 'preferences',
  assistant: 'assistant',
};

const HASH_TO_TAB = {
  overview: 'overview',
  inbox: 'inbox',
  products: 'products',
  orders: 'orders',
  notifications: 'whatsapp',
  whatsapp: 'whatsapp',
  insights: 'insights',
  discounts: 'discounts',
  preferences: 'settings',
  assistant: 'assistant',
};

function buildInitialState() {
  return {
    demoDataVersion: DEMO_DATA_VERSION,
    settings: structuredClone(DEFAULT_STORE_SETTINGS),
    products: structuredClone(INITIAL_PRODUCTS),
    orders: structuredClone(INITIAL_ORDERS),
    conversations: structuredClone(INITIAL_CONVERSATIONS),
    whatsappAlerts: structuredClone(INITIAL_WHATSAPP_ALERTS),
    agentLogs: structuredClone(INITIAL_AGENT_LOGS),
    unmetRequests: [
      {
        id: 'unmet-1',
        productName: 'Crimson Red Oversized Hoodie (XL)',
        size: 'XL',
        timestamp: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
  };
}

function loadDemoState() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.products)) {
        const savedSettings = parsed.settings || {};
        const savedPolicy = savedSettings.discountPolicy || {};
        const seedCampaigns = DEFAULT_STORE_SETTINGS.discountPolicy.campaigns;
        const campaigns = Array.isArray(savedPolicy.campaigns)
          ? savedPolicy.campaigns.map((campaign) => {
              const seedCampaign = seedCampaigns.find(
                (seed) => seed.code?.toUpperCase() === campaign.code?.toUpperCase()
              );
              return {
                ...(seedCampaign || {}),
                ...campaign,
                recommended: campaign.recommended ?? seedCampaign?.recommended ?? false,
              };
            })
          : seedCampaigns;
        if (Number(parsed.demoDataVersion || 0) < DEMO_DATA_VERSION) {
          seedCampaigns.forEach((seedCampaign) => {
            if (!campaigns.some((campaign) => campaign.code === seedCampaign.code)) {
              campaigns.push(structuredClone(seedCampaign));
            }
          });
        }

        return {
          ...buildInitialState(),
          ...parsed,
          demoDataVersion: DEMO_DATA_VERSION,
          settings: {
            ...DEFAULT_STORE_SETTINGS,
            ...savedSettings,
            discountPolicy: {
              ...DEFAULT_STORE_SETTINGS.discountPolicy,
              ...savedPolicy,
              campaigns,
            },
          },
        };
      }
    }
  } catch {
    // Fallback to clean seed
  }
  return buildInitialState();
}

export function StoreProvider({ children }) {
  const [route, setRoute] = useState(() => {
    const h = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
    return HASH_TO_TAB[h] ? 'workspace' : 'landing';
  });
  const [activeTab, setActiveTabState] = useState(() => {
    const h = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
    return HASH_TO_TAB[h] || 'overview';
  });
  const [mode, setMode] = useState('demo');
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState('');
  const [isAgentThinking, setIsAgentThinking] = useState(false);
  const [liveAgentStep, setLiveAgentStep] = useState('');

  const [storeData, setStoreData] = useState(() => loadDemoState());
  const [selectedConversationId, setSelectedConversationId] = useState('');
  const [syncStatus, setSyncStatus] = useState('Demo Mode');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const firebaseApiRef = useRef(null);

  const showToast = useCallback((message, actionLabel = '', onAction = null) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, actionLabel, onAction });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    const hash = TAB_TO_HASH[tab] || 'overview';
    if (typeof window !== 'undefined' && window.location.hash !== `#${hash}`) {
      window.history.replaceState(null, '', `#${hash}`);
    }
  }, []);

  // Sync browser hash changes while in workspace
  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.slice(1);
      if (HASH_TO_TAB[h]) {
        setActiveTabState(HASH_TO_TAB[h]);
        setRoute('workspace');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist demo state locally so refreshes don't wipe test orders
  useEffect(() => {
    if (mode === 'demo') {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(storeData));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [mode, storeData]);

  // Listen to Firebase Google Auth state when configured
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    let unsubscribe = () => {};

    const initializeFirebase = async () => {
      try {
        const [config, authSdk, firestoreSdk] = await Promise.all([
          import('../firebase/config'),
          import('firebase/auth'),
          import('firebase/firestore'),
        ]);
        if (!active) return;

        const api = { ...config, ...authSdk, ...firestoreSdk };
        firebaseApiRef.current = api;
        if (!api.auth || !api.db || !api.googleProvider) {
          setAuthLoading(false);
          return;
        }

        unsubscribe = api.onAuthStateChanged(api.auth, async (firebaseUser) => {
          if (!active) return;
          setUser(firebaseUser);
          if (firebaseUser) {
            try {
              setSyncStatus('Syncing Firestore...');
              const sellerRef = api.doc(api.db, 'sellers', firebaseUser.uid);
              const snap = await api.getDoc(sellerRef);
              if (!active) return;
              if (snap.exists()) {
                const remoteData = snap.data();
                setStoreData({
                  settings: { ...DEFAULT_STORE_SETTINGS, ...(remoteData.settings || {}) },
                  products: remoteData.products || [],
                  orders: remoteData.orders || [],
                  conversations: remoteData.conversations || [],
                  whatsappAlerts: remoteData.whatsappAlerts || [],
                  agentLogs: remoteData.agentLogs || [],
                  unmetRequests: remoteData.unmetRequests || [],
                });
              } else {
                const emptyStore = createEmptySellerState(firebaseUser.displayName);
                await api.setDoc(sellerRef, emptyStore);
                if (!active) return;
                setStoreData(emptyStore);
              }
              setMode('seller');
              setSyncStatus('Firebase Synced');
            } catch (err) {
              if (active) {
                setAuthError(err?.message || 'Could not sync Firestore data.');
                setSyncStatus('Sync Warning');
              }
            }
          } else {
            setMode('demo');
            setSyncStatus('Demo Mode');
          }
          if (active) setAuthLoading(false);
        });
      } catch (err) {
        if (active) {
          setAuthError(err?.message || 'Could not initialize Firebase.');
          setAuthLoading(false);
        }
      }
    };

    void initializeFirebase();
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const persistSellerData = useCallback(
    async (nextData) => {
      const api = firebaseApiRef.current;
      if (mode === 'seller' && user && api?.db) {
        try {
          setSyncStatus('Saving...');
          await api.setDoc(api.doc(api.db, 'sellers', user.uid), nextData, { merge: true });
          setSyncStatus('Firebase Synced');
        } catch {
          setSyncStatus('Offline / Retry');
        }
      }
    },
    [mode, user]
  );

  const updateStore = useCallback(
    (updater) => {
      setStoreData((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persistSellerData(next);
        return next;
      });
    },
    [persistSellerData]
  );

  const enterDemoMode = useCallback(
    (targetTab = 'overview') => {
      setMode('demo');
      setSyncStatus('Demo Mode');
      setActiveTab(targetTab);
      setRoute('workspace');
    },
    [setActiveTab]
  );

  const openConversation = useCallback(
    (convId) => {
      if (convId) {
        setSelectedConversationId(convId);
        updateStore((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === convId ? { ...c, unreadCount: 0 } : c
          ),
        }));
      }
      setActiveTab('inbox');
      setRoute('workspace');
    },
    [setActiveTab, updateStore]
  );

  const resetDemoData = useCallback(() => {
    const fresh = buildInitialState();
    setStoreData(fresh);
    setSelectedConversationId(fresh.conversations[0]?.id || '');
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors
    }
    showToast('Demo data restored');
  }, [showToast]);

  const loginWithGoogle = useCallback(async () => {
    setAuthError('');
    const api = firebaseApiRef.current;
    if (!isFirebaseConfigured || !api?.auth || !api.googleProvider) {
      setAuthError(
        'Firebase keys are not configured yet in .env. Use "Try Demo" now or add VITE_FIREBASE_* keys.'
      );
      return false;
    }
    try {
      await api.signInWithPopup(api.auth, api.googleProvider);
      setActiveTab('overview');
      setRoute('workspace');
      return true;
    } catch (err) {
      setAuthError(err?.message || 'Google Sign-In failed.');
      return false;
    }
  }, [setActiveTab]);

  const loginWithEmail = useCallback(
    async (email, password, createAccount = false) => {
      setAuthError('');
      const api = firebaseApiRef.current;
      if (!isFirebaseConfigured || !api?.auth) {
        setAuthError(
          'Firebase keys are not configured yet in .env. Add VITE_FIREBASE_* keys before using email sign-in.'
        );
        return false;
      }

      try {
        if (createAccount) {
          await api.createUserWithEmailAndPassword(api.auth, email, password);
        } else {
          await api.signInWithEmailAndPassword(api.auth, email, password);
        }
        setActiveTab('overview');
        setRoute('workspace');
        return true;
      } catch (error) {
        const messages = {
          'auth/email-already-in-use': 'An account already uses this email. Choose Sign in instead.',
          'auth/invalid-credential': 'The email or password is incorrect.',
          'auth/invalid-login-credentials': 'The email or password is incorrect.',
          'auth/invalid-email': 'Enter a valid email address.',
          'auth/operation-not-allowed':
            'Email and password sign-in is disabled in Firebase Authentication.',
          'auth/user-not-found': 'The email or password is incorrect.',
          'auth/wrong-password': 'The email or password is incorrect.',
          'auth/weak-password': 'Choose a password with at least 6 characters.',
        };
        setAuthError(
          messages[error?.code] || error?.message || 'Email sign-in could not be completed.'
        );
        return false;
      }
    },
    [setActiveTab]
  );

  const logout = useCallback(async () => {
    const api = firebaseApiRef.current;
    if (api?.auth && user) {
      await api.signOut(api.auth);
    }
    setMode('demo');
    const loaded = loadDemoState();
    setStoreData(loaded);
    setSelectedConversationId(loaded.conversations[0]?.id || '');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#');
    }
    setRoute('landing');
  }, [user]);

  const unreadAlertsCount = storeData.whatsappAlerts.filter((a) => !a.read).length;
  const unreadChatsCount = storeData.conversations.reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0
  );

  return (
    <StoreContext.Provider
      value={{
        route,
        setRoute,
        activeTab,
        setActiveTab,
        mode,
        user,
        authLoading,
        authError,
        setAuthError,
        isFirebaseConfigured,
        syncStatus,
        storeData,
        updateStore,
        selectedConversationId,
        setSelectedConversationId,
        openConversation,
        enterDemoMode,
        resetDemoData,
        loginWithGoogle,
        loginWithEmail,
        logout,
        isAgentThinking,
        setIsAgentThinking,
        liveAgentStep,
        setLiveAgentStep,
        unreadAlertsCount,
        unreadChatsCount,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
