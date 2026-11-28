/**
 * ============================================================================
 *  auth.js — sign in / sign up / sign out (email+password and Google).
 *  After login it makes sure the user has a profile document (ensureProfile)
 *  and puts user + profile into state.js. Error codes → friendly texts: MESSAGES below.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — TO ADD A LOGIN METHOD: add a function here, enable it in the Firebase console, add a button in pages/login.js.
 */
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase.js';
import { ensureProfile, getProfile } from './db.js';
import { setState, state } from './state.js';

let started = false;
let pendingName = null; // name typed on the register form, used when the profile is first created

export function initAuth() {
  if (started) return Promise.resolve();
  started = true;
  getRedirectResult(auth).catch(() => {});
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setState({ user: null, profile: null, ready: true });
        return resolve();
      }
      try {
        const profile = await ensureProfile(user, pendingName);
        pendingName = null;
        setState({ user, profile, ready: true });
      } catch (e) {
        console.error('Profile load failed', e);
        setState({ user, profile: null, ready: true });
      }
      resolve();
    });
  });
}

const MESSAGES = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account with that email.',
  'auth/email-already-in-use': 'That email is already registered. Try signing in.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/invalid-email': 'That email address looks wrong.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
  'auth/network-request-failed': 'No connection. Check your internet.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase yet.',
  'auth/unauthorized-domain': 'This domain is not authorised in Firebase Auth.',
};
export const authMessage = (e) => MESSAGES[e.code] || e.message || 'Something went wrong.';

export async function loginWithGoogle() {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (e) {
    if (e.code === 'auth/popup-blocked') return signInWithRedirect(auth, googleProvider);
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    throw e;
  }
}
export const loginWithEmail = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const registerWithEmail = (name, email, password) => {
  pendingName = name;
  return createUserWithEmailAndPassword(auth, email, password);
};
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const logout = () => signOut(auth);

export async function refreshProfile() {
  if (!state.user) return;
  setState({ profile: await getProfile(state.user.uid) });
}
