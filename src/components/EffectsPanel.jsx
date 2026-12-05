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

// Wider than the phone layout (styles: max-width 760px) the plates dock in
// the header while the page has scrolled no further than this. On a phone
// the burger stays beside the logo until this share of the first screen has
// gone by.
const DOCK_MIN_WIDTH = 761;
const DOCK_SCROLL = 24;
const DOCK_PHONE_SCREEN = 0.5;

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

  // At the top of a page the plates stand in the header, on the line of the
  // logo and flush with the header's right edge; once the page scrolls on
  // they ride down to the corner (user, 2026-12-05). On a phone the burger
  // button does the same: beside the logo on the first screen, in the
  // bottom corner after it (user, 2026-12-05).
  const [docked, setDocked] = useState(false);
  const [phone, setPhone] = useState(
    () => typeof window !== 'undefined' && !window.matchMedia(`(min-width: ${DOCK_MIN_WIDTH}px)`).matches,
  );
  const dockedRef = useRef(false);
  useEffect(() => {
    const root = rootRef.current;
    const wide = window.matchMedia(`(min-width: ${DOCK_MIN_WIDTH}px)`);
    let frame = 0;

    function place() {
      frame = 0;
      const header = document.querySelector('.ai-header, .site-topbar');
      const logo = header?.querySelector('a');
      // On a phone the page scrolls freely, so the plates keep to the header
      // for the whole first screen, not just its very top (user, 2026-12-05).
      const limit = wide.matches ? DOCK_SCROLL : window.innerHeight * DOCK_PHONE_SCREEN;
      const dock = Boolean(header && logo && window.scrollY <= limit);
      if (dock) {
        const box = header.getBoundingClientRect();
        const mark = logo.getBoundingClientRect();
        const inset = parseFloat(getComputedStyle(header).paddingRight) || 0;
        root.style.setProperty('--fx-dock-right', `${document.documentElement.clientWidth - box.right + inset}px`);
        root.style.setProperty('--fx-dock-y', `${mark.top + mark.height / 2 + window.scrollY}px`);
      }
      if (dock === dockedRef.current) {
        return;
      }
      // Glide from where the plates were to where they land: the corner they
      // keep (top right in the header, bottom right below it) stays the
      // reference while the layout swaps underneath.
      const before = root.getBoundingClientRect();
      dockedRef.current = dock;
      root.classList.toggle('fx-panel--docked', dock);
      const after = root.getBoundingClientRect();
      const dx = before.right - after.right;
      const dy = dock ? before.top - after.top : before.bottom - after.bottom;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        root.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
          duration: 520,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
      }
      setOpen(null);
      setDocked(dock);
    }
    const onWidth = () => {
      setOpen(null);
      setPhone(!wide.matches);
      schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };

    place();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    wide.addEventListener('change', onWidth);
    // The header comes and goes with the page (no router: a new page renders
    // in place), and its logo settles once the fonts are in.
    const changes = new MutationObserver(schedule);
    changes.observe(document.body, { childList: true, subtree: true });
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      wide.removeEventListener('change', onWidth);
      changes.disconnect();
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

  const switchButton = (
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
  );

  const settingsRows = (
    <>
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
    </>
  );

  // On a phone the contacts and the settings fold under one burger button
  // (user, 2026-12-05): its sheet holds the links, the CV, the effects switch
  // and their settings.
  if (phone) {
    return (
      <div className={`fx-panel fx-panel--phone${docked ? ' fx-panel--docked' : ''}`} ref={rootRef}>
        {open === 'burger' ? (
          <div className="fx-panel__sheet fx-panel__burger-sheet" id={`${panelId}-burger`}>
            <nav className="fx-panel__menu" aria-label="Contacts">
              {CONTACTS.map((link) => (
                <ContactLink key={link.key} contact={link} className="fx-panel__link" onClick={() => setOpen(null)}>
                  {link.label}
                  <span aria-hidden="true">→</span>
                </ContactLink>
              ))}
            </nav>
            <div className="fx-panel__effects" role="group" aria-label="Effects">
              {switchButton}
              {settingsRows}
            </div>
          </div>
        ) : null}
        <div className="fx-panel__bar">
          <button
            type="button"
            className="fx-panel__burger"
            aria-label={open === 'burger' ? 'Close the menu' : 'Menu'}
            aria-expanded={open === 'burger'}
            aria-controls={open === 'burger' ? `${panelId}-burger` : undefined}
            onClick={() => toggle('burger')}
          >
            <span className="fx-panel__burger-lines" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`fx-panel${docked ? ' fx-panel--docked' : ''}`} ref={rootRef}>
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
            {settingsRows}
          </div>
        ) : null}

        <div className="fx-panel__bar">
          {switchButton}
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
