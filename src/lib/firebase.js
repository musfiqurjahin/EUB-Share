/**
 * ============================================================================
 *  firebase.js — Firebase project connection (auth + Firestore).
 *  The keys below are PUBLIC by design; real protection is firestore.rules.
 *  To use another Firebase project, replace the firebaseConfig values.
 * ============================================================================
 */
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { SECURITY } from '../config.js';

// Web app config is public by design — access is protected by firestore.rules.
const firebaseConfig = {
  apiKey: 'AIzaSyD04RbGEgVCfzA7orjkW8ZUsCtwji968c8',
  authDomain: 'eub-cse.firebaseapp.com',
  projectId: 'eub-cse',
  storageBucket: 'eub-cse.firebasestorage.app',
  messagingSenderId: '545951625862',
  appId: '1:545951625862:web:61e456d880064628139707',
};

export const app = initializeApp(firebaseConfig);

// App Check (reCAPTCHA v3): every Firestore / Auth request carries a token that only your real site can get.
// While developing on localhost a debug token is printed in the browser console — register it in the Firebase console.
if (SECURITY.recaptchaSiteKey) {
  if (import.meta.env.DEV) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  initializeAppCheck(app, { provider: new ReCaptchaV3Provider(SECURITY.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
}
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
