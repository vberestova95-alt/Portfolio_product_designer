/*
 * The visitor's own settings for the AI subdomain's effects (user,
 * 2026-12-05), set on the floating panel (components/EffectsPanel) and kept
 * between visits:
 *   on      — false makes the page plain: the cases as a list, no mercury.
 *   mercury — how much mercury the pointer leaves, 0 (none) to MERCURY_MAX.
 *   spin    — how fast the swirl of cases turns, SPIN_MIN to SPIN_MAX.
 * The mercury (lib/aiWake) reads them every frame; the landing and the panel
 * follow them through useEffects().
 */
import { useSyncExternalStore } from 'react';

const KEY = 'vb_ai_effects';
// The answer to "Do you like carousels?" from before the panel: a "No" then
// meant the plain page.
const VIEW_KEY = 'vb_ai_view';

export const MERCURY_MAX = 3;
export const SPIN_MIN = 0.4;
export const SPIN_MAX = 3;

const DEFAULTS = { on: true, mercury: 1, spin: 1 };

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
      mercury: clamp(saved.mercury, 0, MERCURY_MAX, DEFAULTS.mercury),
      spin: clamp(saved.spin, SPIN_MIN, SPIN_MAX, DEFAULTS.spin),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

let state = typeof window === 'undefined' ? { ...DEFAULTS } : read();
const listeners = new Set();

export const getEffects = () => state;

export function setEffects(patch) {
  state = { ...state, ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Without storage the settings last until the page is left.
  }
  listeners.forEach((listener) => listener(state));
}

export function onEffects(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useEffects() {
  return useSyncExternalStore(onEffects, getEffects, getEffects);
}
