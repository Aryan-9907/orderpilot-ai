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
import { readSellerCache, writeSellerCache } from '../services/sellerStorage';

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

function normalizeSellerData(data = {}) {
  return {
    settings: { ...DEFAULT_STORE_SETTINGS, ...(data.settings || {}) },
    products: Array.isArray(data.products) ? data.products : [],
    orders: Array.isArray(data.orders) ? data.orders : [],
    conversations: Array.isArray(data.conversations) ? data.conversations : [],
    whatsappAlerts: Array.isArray(data.whatsappAlerts) ? data.whatsappAlerts : [],
    agentLogs: Array.isArray(data.agentLogs) ? data.agentLogs : [],
    unmetRequests: Array.isArray(data.unmetRequests) ? data.unmetRequests : [],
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
  const sellerWriteQueueRef = useRef(Promise.resolve());
  const sellerWriteSequenceRef = useRef(0);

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
        const [config, authSdk, databaseSdk] = await Promise.all([
          import('../firebase/config'),
          import('firebase/auth'),
          import('firebase/database'),
        ]);
        if (!active) return;

        const api = { ...config, ...authSdk, ...databaseSdk };
        firebaseApiRef.current = api;
        if (!api.auth || !api.database || !api.googleProvider) {
          setAuthLoading(false);
          return;
        }

        unsubscribe = api.onAuthStateChanged(api.auth, async (firebaseUser) => {
          if (!active) return;
          setUser(firebaseUser);
          if (firebaseUser) {
            const cachedSeller = readSellerCache(firebaseUser.uid);
            try {
              setSyncStatus('Syncing Realtime Database...');
              const sellerRef = api.ref(api.database, `sellers/${firebaseUser.uid}`);
              const snap = await api.get(sellerRef);
              if (!active) return;

              if (cachedSeller?.pendingSync || (!snap.exists() && cachedSeller)) {
                setStoreData(cachedSeller.data);
                setMode('seller');
                setSyncStatus('Saving local changes...');
                await api.set(sellerRef, cachedSeller.data);
                if (!active) return;
                writeSellerCache(firebaseUser.uid, cachedSeller.data, false);
              } else if (snap.exists()) {
                const remoteData = normalizeSellerData(snap.val());
                setStoreData(remoteData);
                writeSellerCache(firebaseUser.uid, remoteData, false);
              } else {
                const emptyStore = createEmptySellerState(firebaseUser.displayName);
                setStoreData(emptyStore);
                setMode('seller');
                writeSellerCache(firebaseUser.uid, emptyStore, true);
                await api.set(sellerRef, emptyStore);
                if (!active) return;
                writeSellerCache(firebaseUser.uid, emptyStore, false);
              }
              setMode('seller');
              setSyncStatus('Realtime Database Synced');
            } catch {
              if (active) {
                const fallbackData =
                  cachedSeller?.data || createEmptySellerState(firebaseUser.displayName);
                const savedLocally = writeSellerCache(firebaseUser.uid, fallbackData, true);
                setStoreData(fallbackData);
                setMode('seller');
                setAuthError(
                  savedLocally
                    ? 'Realtime Database is unavailable. Your seller data is saved in this browser only.'
                    : 'Realtime Database and browser storage are unavailable. Changes may not survive a refresh.'
                );
                setSyncStatus(savedLocally ? 'Saved Locally' : 'Save Failed');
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
      const uid = user?.uid;
      if (mode !== 'seller' || !uid) return;

      const savedLocally = writeSellerCache(uid, nextData, true);
      const api = firebaseApiRef.current;
      if (!api?.database) {
        setSyncStatus(savedLocally ? 'Saved Locally' : 'Save Failed');
        return;
      }

      const sequence = ++sellerWriteSequenceRef.current;
      setSyncStatus('Saving...');
      const write = sellerWriteQueueRef.current
        .catch(() => {})
        .then(() => api.set(api.ref(api.database, `sellers/${uid}`), nextData))
        .then(() => {
          if (sequence !== sellerWriteSequenceRef.current) return;
          writeSellerCache(uid, nextData, false);
          setSyncStatus('Realtime Database Synced');
        })
        .catch(() => {
          if (sequence === sellerWriteSequenceRef.current) {
            setSyncStatus(savedLocally ? 'Saved Locally' : 'Save Failed');
          }
        });
      sellerWriteQueueRef.current = write;
      await write;
    },
    [mode, user]
  );

  useEffect(() => {
    if (mode !== 'seller' || !user?.uid || typeof window === 'undefined') return undefined;

    const retryPendingSync = () => {
      const cachedSeller = readSellerCache(user.uid);
      if (cachedSeller?.pendingSync) {
        void persistSellerData(cachedSeller.data);
      }
    };

    window.addEventListener('online', retryPendingSync);
    return () => window.removeEventListener('online', retryPendingSync);
  }, [mode, persistSellerData, user?.uid]);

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
