import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { firebaseConfig, isFirebaseConfigured } from './env';

export { isFirebaseConfigured };

let app = null;
let auth = null;
let database = null;
let googleProvider = null;
let analytics = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  database = getDatabase(app, firebaseConfig.databaseURL);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });

  if (firebaseConfig.measurementId && typeof window !== 'undefined') {
    void isSupported()
      .then((supported) => {
        if (supported) analytics = getAnalytics(app);
      })
      .catch((error) => {
        console.error('Firebase Analytics could not initialize.', error);
      });
  }
}

export { app, auth, database, googleProvider, analytics };
