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
