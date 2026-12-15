import React, { useEffect, useRef } from 'react';
import { ContactLink } from './ContactLink.jsx';
import { aiContacts } from '../lib/aiContacts.js';
import { PAGE_LINKS } from '../lib/aiPageLinks.js';
import { attachAiCube } from '../lib/aiCube.js';
import { BrandLogo } from './BrandLogo.jsx';

/*
 * Parts of the AI landing (/ai-portfolio, /ai-projects and the AI subdomain):
 * the frames it shows, the blue cube, and the subdomain's own header.
 */

const IMAGE_PATTERN = /\.(webp|jpe?g|png|avif)(\?.*)?$/i;

/*
 * Every image a case study uses, in the order it appears, so the hero shows
 * real frames of the work rather than only the covers.
 */
export function collectImages(value, found = new Set()) {
  if (typeof value === 'string') {
    if (IMAGE_PATTERN.test(value)) {
      found.add(value);
    }
  } else if (Array.isArray(value)) {
    value.forEach((entry) => collectImages(entry, found));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((entry) => collectImages(entry, found));
  }
  return found;
}

/* A project's cover first, then up to `limit - 1` frames from its case. */
export function projectFrames(item, caseStudy, limit = 4) {
  const frames = [item.image?.src, ...collectImages(caseStudy)].filter(Boolean);
  return [...new Set(frames)].slice(0, limit);
}

/*
 * The blue cube in its clear shell (lib/aiCube.js), over a plain square
 * fallback. `detail` ({ src, crop }) puts a case's interface inside it;
 * `frosted` makes it milky glass instead of blue.
 */
export function CubeShape({ className = '', shapeRef, detail = null, frosted = false, link = null }) {
  const canvasRef = useRef(null);

  useEffect(() => attachAiCube(canvasRef.current, { frosted }), [frosted]);

  useEffect(() => {
    if (detail?.src) {
      canvasRef.current?.dispatchEvent(new CustomEvent('cube:detail', { detail }));
    }
  }, [detail?.src, detail?.crop?.join(), detail?.net, detail?.hold]);

  // With `link` ({ href, label, onHold }) the cube opens the case it holds
  // (user, 2026-12-05), and holds the middle still while pointed at.
  if (link) {
    return (
      <a
        className={`ai-shape ai-shape--link ${className}`}
        ref={shapeRef}
        href={link.href}
        aria-label={link.label}
        onPointerEnter={() => link.onHold?.(true)}
        onPointerLeave={() => link.onHold?.(false)}
        onFocus={() => link.onHold?.(true)}
        onBlur={() => link.onHold?.(false)}
      >
        <canvas className="ai-shape__canvas" ref={canvasRef} aria-hidden="true" />
      </a>
    );
  }

  return (
    <div className={`ai-shape ${className}`} ref={shapeRef} aria-hidden="true">
      <canvas className="ai-shape__canvas" ref={canvasRef} />
    </div>
  );
}

/*
 * The subdomain's header: the site's mark and the main site's contacts with
 * the privacy page (lib/aiContacts). On a phone they move to the bottom bar.
 */
// Wider than a phone, the logo and links pin to the top of the screen once
// the page has scrolled further than this; the contacts' plate (EffectsPanel)
// stays at the top too while the home is open (html.ai-home-pins).
const FLOAT_MIN_WIDTH = 761;
const FLOAT_SCROLL = 24;

export function ConceptHeader({ profile, pages = false }) {
  const links = aiContacts(profile);
  const startRef = useRef(null);

  useEffect(() => {
    const plate = startRef.current;
    if (!pages || !plate) {
      return undefined;
    }
    const wide = window.matchMedia(`(min-width: ${FLOAT_MIN_WIDTH}px)`);
    const root = document.documentElement;
    root.classList.add('ai-home-pins');
    let floating = false;
    let frame = 0;

    function place() {
      frame = 0;
      const float = wide.matches && window.scrollY > FLOAT_SCROLL;
      if (float === floating) {
        return;
      }
      // Glide from where it was to where it lands.
      const before = plate.getBoundingClientRect();
      floating = float;
      plate.classList.toggle('is-floating', float);
      plate.classList.toggle('fx-panel__bar', float);
      const after = plate.getBoundingClientRect();
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const dy = before.top + before.height / 2 - (after.top + after.height / 2);
        plate.animate([{ translate: `${before.left - after.left}px ${dy}px` }, { translate: '0 0' }], {
          duration: 520,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };

    place();
    window.addEventListener('scroll', schedule, { passive: true });
    wide.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      wide.removeEventListener('change', schedule);
      plate.classList.remove('is-floating', 'fx-panel__bar');
      root.classList.remove('ai-home-pins');
    };
  }, [pages]);

  return (
    <header className="ai-header">
      {/* The logo, and beside it the home's sections as plain text (user,
          2026-12-16). On the home, on a wide screen, once the page scrolls
          they stay at the top of the screen on a glass plate, as the
          contacts' plate does on the right. */}
      <div className={`ai-header__start${pages ? ' ai-header__start--plate' : ''}`} ref={startRef}>
        <a className="ai-header__mark" href="/">
          <BrandLogo name={profile.name} />
        </a>

        {pages ? (
          <nav className="ai-header__pages" aria-label="On this page">
            {PAGE_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        ) : null}
      </div>

      <nav className="ai-header__nav" aria-label="AI portfolio">
        {links.map((link) => (
          <ContactLink key={link.key} contact={link} />
        ))}
      </nav>
    </header>
  );
}

// A four-point sparkle, the mark of work built with AI.
function Sparkle({ size = 12 }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path
        d="M8 0.5c0.5 3.9 3.6 7 7.5 7.5-3.9 0.5-7 3.6-7.5 7.5-0.5-3.9-3.6-7-7.5-7.5 3.9-0.5 7-3.6 7.5-7.5z"
        fill="currentColor"
      />
    </svg>
  );
}

/*
 * The cases as a plain list, for those who would rather not ride the
 * carousel: each title over a line, its one-line pitch beside it, and a
 * preview of the case following the pointer along the list. The work built
 * with AI (`ai` on the item) follows the product work a step apart; it and
 * Fluffy Chumb (`aiMark`) carry a sparkle by the title (user, 2026-12-16).
 */
// The figures a case leads with: its hero numbers, less the ones it cannot
// show (NDA).
function caseMetrics(caseStudy) {
  return (caseStudy?.hero?.stats ?? []).filter((stat) => stat.value && stat.value !== 'NDA').slice(0, 3);
}

/*
 * The cases as a list. Each row gives the case's figures at the right, set
 * like the experience summaries, or its pitch where it has none (user,
 * 2026-12-05); pointed at, the case's cover follows the cursor.
 */
export function WorkList({ items, caseStudies = {} }) {
  const previewRef = useRef(null);
  const imageRef = useRef(null);

  function move(event) {
    const preview = previewRef.current;
    if (!preview) {
      return;
    }
    const box = preview.parentElement.getBoundingClientRect();
    preview.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px)`;
    // Where it would run off the right edge, it goes to the cursor's left.
    const room = window.innerWidth - event.clientX - 24 > preview.offsetWidth;
    preview.style.setProperty('--preview-x', room ? '24px' : 'calc(-100% - 24px)');
  }

  function show(event, item) {
    if (!previewRef.current || !item.image?.src) {
      return;
    }
    imageRef.current.src = item.image.src;
    previewRef.current.classList.add('is-on');
    move(event);
  }

  function hide() {
    previewRef.current?.classList.remove('is-on');
  }

  const groups = [items.filter((item) => !item.ai), items.filter((item) => item.ai)].filter(
    (group) => group.length,
  );

  return (
    <div className="ai-list" onPointerLeave={hide}>
      {groups.map((group) => (
        <ul key={group[0].id} className="ai-list__rows">
          {group.map((item) => {
            const metrics = caseMetrics(caseStudies[item.href]);
            return (
              <li key={item.id}>
                <a
                  className="ai-list__row"
                  href={item.href}
                  onPointerEnter={(event) => show(event, item)}
                  onPointerMove={move}
                >
                  <span className="ai-list__name">
                    <span className="ai-list__title">
                      {item.title}
                      {item.aiMark ? (
                        <span className="ai-list__mark" title="Made with AI">
                          <Sparkle size={16} />
                          <span className="visually-hidden">, made with AI</span>
                        </span>
                      ) : null}
                    </span>
                  </span>
                  {metrics.length ? (
                    <span className="ai-list__metrics">
                      {metrics.map((stat) => (
                        <span key={stat.label} className="ai-list__metric">
                          <b>{stat.value}</b> {stat.label}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="ai-list__metrics">{item.description}</span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      ))}
      <div className="ai-list__preview" ref={previewRef} aria-hidden="true">
        {/* Starts on the first cover, so the image is never empty before a hover. */}
        <img ref={imageRef} src={items[0]?.image?.src} alt="" />
      </div>
    </div>
  );
}
