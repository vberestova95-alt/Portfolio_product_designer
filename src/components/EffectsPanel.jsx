import React, { useEffect, useId, useRef, useState } from 'react';
import { profile } from '../data/portfolioData.js';
import { aiContacts } from '../lib/aiContacts.js';
import { MERCURY_MAX, SPIN_MAX, SPIN_MIN, setEffects, useEffects } from '../lib/effects.js';
import { ContactLink } from './ContactLink.jsx';

const CONTACTS = aiContacts(profile);

// Settings on a phone: the icon alone (user, 2026-12-05).
function SettingsIcon() {
  return (
    <svg className="fx-panel__icon" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path d="M2 4.5h7M13 4.5h1M2 11.5h1M7 11.5h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="11" cy="4.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="5" cy="11.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
// The CV has a button of its own on the bar; the rest open from Contacts.
const CV = CONTACTS.find((link) => link.key === 'cv');
const MENU = CONTACTS.filter((link) => link.key !== 'cv');

/*
 * The floating button in the bottom corner of every page of the AI subdomain
 * (user, 2026-12-05), and the settings it opens: how much mercury the pointer
 * leaves and how fast the swirl of cases turns. Beside it on one bar, a
 * switch for all the effects: off, the page goes plain, the cases a list,
 * the pointer bare (user, 2026-12-05). Kept between visits (lib/effects).
 * The bar also carries the contacts the header had (user, 2026-12-05):
 * Contacts opens LinkedIn, email and the privacy page, and the CV is a
 * button of its own. On a phone it runs along the foot of the screen as a
 * navigation bar.
 */
export function EffectsPanel() {
  const effects = useEffects();
  // What is open above the bar: 'settings', 'menu' (on a phone) or nothing.
  const [open, setOpen] = useState(null);
  const toggle = (sheet) => setOpen((current) => (current === sheet ? null : sheet));
  const rootRef = useRef(null);
  const panelId = useId();

  // The consent banner sits centred at the foot of the screen: while it is
  // up and runs under the plates (on a phone, or a narrow window), they sit
  // just above it.
  useEffect(() => {
    const root = rootRef.current;
    let watched = null;
    const sizes = new ResizeObserver(() => lift());
    function lift() {
      const banner = document.querySelector('.consent-banner');
      if (banner !== watched) {
        if (watched) sizes.unobserve(watched);
        if (banner) sizes.observe(banner);
        watched = banner;
      }
      const box = banner?.getBoundingClientRect();
      const own = root?.getBoundingClientRect();
      const under = box && own && box.left < own.right && box.right > own.left;
      root?.style.setProperty('--fx-lift', under ? `${banner.offsetHeight + 12}px` : '0px');
    }
    const changes = new MutationObserver(lift);
    changes.observe(document.body, { childList: true, subtree: true });
    lift();
    return () => {
      changes.disconnect();
      sizes.disconnect();
    };
  }, []);

  // Closes on a click elsewhere or on Escape.
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(null);
      }
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(null);
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="fx-panel" ref={rootRef}>
      {/* Two floating plates side by side, each with what it opens above it:
          the contacts first — Contacts primary, the CV secondary — then the
          effects (user, 2026-12-05). */}
      <div className="fx-panel__group">
        {open === 'menu' ? (
          <nav className="fx-panel__sheet fx-panel__menu" id={`${panelId}-menu`} aria-label="Contacts">
            {MENU.map((link) => (
              <ContactLink key={link.key} contact={link} className="fx-panel__link" onClick={() => setOpen(null)}>
                {link.label}
                <span aria-hidden="true">→</span>
              </ContactLink>
            ))}
          </nav>
        ) : null}

        <div className="fx-panel__bar fx-panel__bar--contacts">
          <button
            type="button"
            className="fx-panel__open fx-panel__open--primary"
            aria-expanded={open === 'menu'}
            aria-controls={open === 'menu' ? `${panelId}-menu` : undefined}
            onClick={() => toggle('menu')}
          >
            Contacts
          </button>
          {CV ? (
            <ContactLink
              contact={CV}
              className="fx-panel__open fx-panel__open--secondary fx-panel__cv"
              onClick={() => setOpen(null)}
            />
          ) : null}
        </div>
      </div>

      <div className="fx-panel__group">
        {open === 'settings' ? (
          <div className="fx-panel__sheet" id={panelId} role="group" aria-label="Effects">
            <label className="fx-panel__row">
              <span className="fx-panel__label">
                Mercury
                <span className="fx-panel__value">
                  {effects.on ? (effects.mercury === 0 ? 'Off' : `${Math.round(effects.mercury * 100)}%`) : 'Off'}
                </span>
              </span>
              <input
                type="range"
                min="0"
                max={MERCURY_MAX}
                step="0.05"
                value={effects.mercury}
                disabled={!effects.on}
                onChange={(event) => setEffects({ mercury: Number(event.target.value) })}
              />
            </label>

            <label className="fx-panel__row">
              <span className="fx-panel__label">
                Carousel speed
                <span className="fx-panel__value">{effects.on ? `×${effects.spin.toFixed(1)}` : 'Off'}</span>
              </span>
              <input
                type="range"
                min={SPIN_MIN}
                max={SPIN_MAX}
                step="0.1"
                value={effects.spin}
                disabled={!effects.on}
                onChange={(event) => setEffects({ spin: Number(event.target.value) })}
              />
            </label>
          </div>
        ) : null}

        <div className="fx-panel__bar">
          <button
            type="button"
            className="fx-panel__switch"
            role="switch"
            aria-checked={effects.on}
            onClick={() => setEffects({ on: !effects.on })}
          >
            <span className="fx-panel__track" aria-hidden="true">
              <span className="fx-panel__knob" />
            </span>
            Effects
          </button>
          <button
            type="button"
            className="fx-panel__open"
            aria-label="Effects settings"
            aria-expanded={open === 'settings'}
            aria-controls={open === 'settings' ? panelId : undefined}
            onClick={() => toggle('settings')}
          >
            <SettingsIcon />
            <span className="fx-panel__text">Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}
