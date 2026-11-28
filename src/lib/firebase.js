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
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
