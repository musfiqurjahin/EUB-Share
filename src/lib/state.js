/**
 * ============================================================================
 *  state.js — tiny global store: who is signed in.
 *    state.user     Firebase auth user (or null)
 *    state.profile  their users/{uid} document (username, photo, isPublic …)
 *  Use subscribe(fn) to react to changes, setState(patch) to update.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — Keep this tiny: only data that many pages need. Page-specific data stays inside the page.
 */
/** Tiny global store for auth + profile. */
export const state = { user: null, profile: null, ready: false };

const subs = new Set();
export const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const setState = (patch) => {
  Object.assign(state, patch);
  subs.forEach((fn) => fn(state));
};
