import React, { useEffect, useRef } from 'react';
import { ContactLink } from './ContactLink.jsx';
import { aiContacts } from '../lib/aiContacts.js';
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
  }, [detail?.src, detail?.crop?.join(), detail?.net]);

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
export function ConceptHeader({ profile }) {
  const links = aiContacts(profile);

  return (
    <header className="ai-header">
      <a className="ai-header__mark" href="/">
        <BrandLogo name={profile.name} />
      </a>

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
 * with AI (`ai` on the item) follows the product work a step apart, each
 * with a small tag over its title (user, 2026-12-05).
 */
// The figures a case leads with: its hero numbers, less the ones it cannot
// show (NDA).
function caseMetrics(caseStudy) {
  return (caseStudy?.hero?.stats ?? []).filter((stat) => stat.value && stat.value !== 'NDA').slice(0, 3);
}

// How many of a case's screens fan out beside the list, and how far apart.
const PREVIEW_COUNT = 3;

/*
 * The cases as a list. Each row gives the case's figures, set like the
 * experience summaries, or its pitch where it has none; pointed at, a few of
 * its screens fan out to the right of the list, a small step apart (user,
 * 2026-12-05).
 */
export function WorkList({ items, caseStudies = {} }) {
  const listRef = useRef(null);
  const previewRef = useRef(null);

  function show(event, item) {
    const preview = previewRef.current;
    const frames = projectFrames(item, caseStudies[item.href], PREVIEW_COUNT);
    if (!preview || !frames.length) {
      return;
    }
    const list = listRef.current.getBoundingClientRect();
    const row = event.currentTarget.getBoundingClientRect();
    preview.style.setProperty('--y', `${row.top + row.height / 2 - list.top}px`);
    [...preview.children].forEach((image, index) => {
      if (frames[index]) {
        image.src = frames[index];
        image.hidden = false;
      } else {
        image.hidden = true;
      }
    });
    preview.classList.remove('is-on');
    // Restarts the fan for the new case.
    void preview.offsetWidth;
    preview.classList.add('is-on');
  }

  function hide() {
    previewRef.current?.classList.remove('is-on');
  }

  const groups = [items.filter((item) => !item.ai), items.filter((item) => item.ai)].filter(
    (group) => group.length,
  );

  return (
    <div className="ai-list" ref={listRef} onPointerLeave={hide}>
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
                >
                  <span className="ai-list__name">
                    {item.ai ? (
                      <span className="ai-list__tag">
                        <Sparkle />
                        Created by AI
                      </span>
                    ) : null}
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
        {Array.from({ length: PREVIEW_COUNT }, (_, index) => (
          <img key={index} alt="" style={{ '--i': index }} hidden />
        ))}
      </div>
    </div>
  );
}
