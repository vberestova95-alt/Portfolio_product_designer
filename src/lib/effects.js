/*
 * The visitor's own settings for the AI subdomain's effects (user,
 * 2026-12-05), set on the floating panel (components/EffectsPanel) and kept
 * between visits:
 *   on      — false makes the page plain: the cases as a list, no mercury.
 *   mercury — how much mercury the pointer leaves, 0 (none) to MERCURY_MAX.
 *   spin    — how fast the swirl of cases turns, SPIN_MIN to SPIN_MAX.
 * The mercury (lib/aiWake) reads them every frame; the landing and the panel
 * follow them through useEffects().
 *
 * The switch is kept apart for the home and for the pages inside (the cases,
 * the concepts, privacy): inside they start off (user, 2026-12-14) and come
 * on only once turned on there. Turned off on the home, they go off inside
 * too. Every page is a full load, so which one this is is known at the start.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'vb_ai_effects';
// The answer to "Do you like carousels?" from before the panel: a "No" then
// meant the plain page.
const VIEW_KEY = 'vb_ai_view';

export const MERCURY_MAX = 3;
export const SPIN_MIN = 0.4;
export const SPIN_MAX = 3;

// Mercury starts at none: the visitor turns it up on the panel (user, 2026-12-14).
const DEFAULTS = { on: true, inner: false, mercury: 0, spin: 1 };

const HOME_PATHS = new Set(['/', '/index.html', '/ai-portfolio', '/ai-projects']);
const home =
  typeof window === 'undefined' || HOME_PATHS.has(window.location.pathname.replace(/(.)\/$/, '$1'));

const clamp = (value, low, high, fallback) =>
  Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;

function read() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
    if (!saved) {
      return { ...DEFAULTS, on: window.localStorage.getItem(VIEW_KEY) !== 'list' };
    }
    return {
      on: saved.on !== false,
      inner: saved.inner === true,
      mercury: clamp(saved.mercury, 0, MERCURY_MAX, DEFAULTS.mercury),
      spin: clamp(saved.spin, SPIN_MIN, SPIN_MAX, DEFAULTS.spin),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

let state = typeof window === 'undefined' ? { ...DEFAULTS } : read();
// What this page sees: `on` is the home's switch or the inside one.
const view = () => ({ ...state, on: home ? state.on : state.inner });
let snapshot = view();
const listeners = new Set();

export const getEffects = () => snapshot;

export function setEffects(patch) {
  const { on, ...rest } = patch;
  state = { ...state, ...rest };
  if (on !== undefined) {
    if (home) {
      state.on = on;
      if (!on) {
        state.inner = false;
      }
    } else {
      state.inner = on;
    }
  }
  snapshot = view();
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Without storage the settings last until the page is left.
  }
  listeners.forEach((listener) => listener(snapshot));
}

export function onEffects(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useEffects() {
  return useSyncExternalStore(onEffects, getEffects, getEffects);
}
