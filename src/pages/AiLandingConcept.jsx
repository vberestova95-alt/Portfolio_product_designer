import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ConceptHeader, CubeShape, projectFrames } from '../components/AiConcept.jsx';
import { AiCases, AiConcepts, AiExperience, AiGame } from '../components/AiSections.jsx';
import { AiFooter } from '../components/AiFooter.jsx';
import { SiteHeader } from '../components/SiteHeader.jsx';
// The photo on all six faces of the cube, laid out as lib/cubeNet.js says.
// A film portrait of hers (user, 2026-12-16; BoxLab31).
import profileCube from '../assets/intro/profile-cube-film.jpg';
import { aiCubeFaces } from '../data/aiCubeFaces.js';
import { aiLandingDetails } from '../data/aiLandingDetails.js';
import { attachAiVortex } from '../lib/aiVortex.js';
import '../styles/aiConcept.css';

// How long each project stays in the middle before the next one comes up.
const CYCLE_MS = 7000;
// The longest the loader stays up, even if a picture never comes.
const LOADER_MAX_MS = 8000;
// The introduction stays a little longer than a case before moving on.
const INTRO_MS = 10000;

/*
 * The subdomain's first screen in this variant (user, 2026-12-16): no swirl,
 * one big cube in the middle. Its first face is the designer — her photo and
 * who she is — and the cases follow, one at a time.
 */
const INTRO = {
  id: 'intro',
  href: '#experience',
  title: "Hi, I'm Vladislava",
  description:
    'Product designer with 7 years in B2C and B2B products across gaming, fintech, proptech, HR Tech, logistics and SaaS. Most recently at BetBoom; before that Ronas IT, Doubletapp, Ujin and HelpHub.',
  // `hold`: the cube stops turning with the face upright (lib/aiCube).
  detail: { src: profileCube, net: true, hold: true },
};

function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d="M6 3.5 10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/*
 * The AI landing, all on one screen. The work spirals out of the blue cube
 * straight away, with no question first (user, 2026-12-07), and the frames
 * are the way into the cases — pointing at one names its project in the
 * middle, a click opens it; with nothing pointed at, the middle goes
 * through the projects on its own. With the effects off on the floating
 * panel (lib/effects) the page is plain and the cases are a list. Along the
 * bottom, the numbers on the left and the tools on the right. Opened by the
 * main site's AI projects link and, on its own, as the home of the AI
 * subdomain (`standalone`).
 *
 * On the subdomain (user, 2026-11-14) the cube in the middle is frosted
 * glass with the case it names inside, the case changes with each rush of
 * the swirl rather than on a timer, the bottom row is gone, and the page
 * goes on a screen at a time into `more`: { experiences }
 * (components/AiSections) — the concepts, the cases as a list (unless the
 * first screen already is one) and the game.
 */

/*
 * The one catch on the home (user, 2026-12-16): stopped with most of the UI
 * concepts' block on screen and an edge of it showing, the page glides on to
 * the block as one whole screen. With less of it showing the page stays where
 * it is. Any new wheel, touch or key stops the glide at once.
 */
const CATCH_QUIET_MS = 160;

function glideTime(distance) {
  return Math.min(900, 420 + Math.abs(distance) * 0.45);
}

function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function attachConceptsCatch() {
  let timer = 0;
  let frame = 0;
  let gliding = false;
  let touching = false;

  function stopGlide() {
    if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    gliding = false;
  }

  function glide(by) {
    const from = window.scrollY;
    const time = glideTime(by);
    const start = performance.now();
    gliding = true;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / time);
      window.scrollTo({ top: from + by * ease(t), behavior: 'instant' });
      if (t < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        frame = 0;
        gliding = false;
      }
    };
    frame = window.requestAnimationFrame(tick);
  }

  function settle() {
    if (touching || gliding) {
      return;
    }
    const block = document.querySelector('.ai-more--concepts');
    if (!block) {
      return;
    }
    const box = block.getBoundingClientRect();
    const screen = window.innerHeight;
    const topShows = box.top > 1 && box.top < screen - 1;
    const footShows = box.bottom > 1 && box.bottom < screen - 1;
    if (!topShows && !footShows) {
      return;
    }
    const shown = Math.min(box.bottom, screen) - Math.max(box.top, 0);
    if (shown <= screen / 2) {
      return;
    }
    const by = box.top;
    if (Math.abs(by) > 1) {
      glide(by);
    }
  }

  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, CATCH_QUIET_MS);
  };
  const onScroll = () => {
    if (gliding) {
      return;
    }
    wait();
  };
  // The reader's own hand always wins over the glide.
  const onHand = () => {
    if (gliding) {
      stopGlide();
    }
  };
  const onTouchStart = () => {
    touching = true;
    onHand();
  };
  const onTouchEnd = () => {
    touching = false;
    wait();
  };
  const onKey = (event) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
      onHand();
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('wheel', onHand, { passive: true });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });
  window.addEventListener('keydown', onKey);
  return () => {
    window.clearTimeout(timer);
    stopGlide();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('wheel', onHand);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('keydown', onKey);
  };
}

/*
 * How far down the home the reader is, 0 at the top to 1 at the end, as
 * --ai-wash on the root: the light wash under the page deepens with it, so
 * the top stays near the page's grey (user, 2026-12-16).
 */
function attachWashDepth() {
  const root = document.documentElement;
  let frame = 0;
  const update = () => {
    frame = 0;
    const room = root.scrollHeight - window.innerHeight;
    const depth = room > 0 ? Math.min(1, Math.max(0, window.scrollY / room)) : 0;
    root.style.setProperty('--ai-wash', depth.toFixed(3));
  };
  const onScroll = () => {
    if (!frame) {
      frame = window.requestAnimationFrame(update);
    }
  };
  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  return () => {
    window.cancelAnimationFrame(frame);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    root.style.removeProperty('--ai-wash');
  };
}

export function AiLandingConcept({
  page,
  projects,
  caseStudies,
  profile,
  standalone = false,
  more = null,
}) {
  const canvasRef = useRef(null);
  const shapeRef = useRef(null);
  const copyRef = useRef(null);
  const footRef = useRef(null);
  const activeRef = useRef(0);
  // The effects always stay on (user, 2026-12-16): the cases spin.
  const view = 'carousel';
  const [active, setActive] = useState(0);
  // The middle holds still while the mouse is on a frame or on the text itself.
  const [onFrame, setOnFrame] = useState(false);
  const [onText, setOnText] = useState(false);
  const [onStage, setOnStage] = useState(false);
  // Until the swirl's pictures are in, a plain loader covers the first screen
  // (user, 2026-12-14); it goes after LOADER_MAX_MS whatever happens.
  const [ready, setReady] = useState(false);
  const held = onFrame || onText || onStage;
  const heldRef = useRef(held);
  heldRef.current = held;
  const carousel = view === 'carousel';
  // On the subdomain the cube alone holds the first screen, the
  // introduction first and the cases after it.
  const single = standalone;
  const slides = useMemo(() => (single ? [INTRO, ...projects] : projects), [single, projects]);
  const { hero, pipeline, numbers } = page;

  activeRef.current = active;

  // The arrows beside the cube: a case back or on.
  const step = (by) => setActive((current) => (current + by + slides.length) % slides.length);

  // Projects take turns along the arms, so one project's frames never bunch up.
  // A case shows its hand-drawn faces on the subdomain (data/aiCubeFaces.js),
  // else its picked details, else its own screenshots.
  const faces = (item) =>
    standalone && aiCubeFaces[item.href] ? { src: aiCubeFaces[item.href], net: true } : null;
  const frames = useMemo(() => {
    const lists = projects.map(
      (item) =>
        (faces(item) ? [faces(item)] : null) ??
        aiLandingDetails[item.href] ??
        projectFrames(item, caseStudies[item.href], 5).map((src) => ({ src })),
    );
    const longest = Math.max(...lists.map((list) => list.length));
    const mixed = [];
    for (let round = 0; round < longest; round += 1) {
      lists.forEach((list, project) => {
        if (list[round]) {
          mixed.push({ ...list[round], project });
        }
      });
    }
    return mixed;
  }, [projects, caseStudies, standalone]);

  // Come from another page by a header link (/#cases, /#experience): the
  // sections are drawn after the browser looked for them, so go there once
  // they are, and again when the pictures above have settled.
  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (!target) {
      return undefined;
    }
    const go = () => document.getElementById(target)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    const frame = requestAnimationFrame(go);
    window.addEventListener('load', go, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('load', go);
    };
  }, []);

  useEffect(() => {
    if (!carousel || single) {
      return undefined;
    }
    return attachAiVortex(canvasRef.current, {
      frames,
      clear: shapeRef.current,
      avoid: [copyRef.current, footRef.current],
      getFocus: () => activeRef.current,
      onHover: (project) => {
        setOnFrame(project !== null);
        if (project !== null) {
          setActive(project);
        }
      },
      onPick: (project) => setActive(project),
      onSelect: (project) => window.location.assign(projects[project].href),
      silk: standalone,
      // On the subdomain each rush brings the next case, unless the mouse holds one.
      onReady: () => setReady(true),
      onSurge: standalone
        ? () => {
            if (!heldRef.current) {
              setActive((current) => (current + 1) % projects.length);
            }
          }
        : null,
    });
  }, [carousel, single, frames, projects, standalone]);

  // With no swirl, the loader waits for the photo the cube opens on.
  useEffect(() => {
    if (!carousel || !single) {
      return undefined;
    }
    let live = true;
    const image = new Image();
    image.onload = image.onerror = () => live && setReady(true);
    image.src = INTRO.detail.src;
    return () => {
      live = false;
    };
  }, [carousel, single]);

  useEffect(() => {
    if (!carousel || ready) {
      return undefined;
    }
    const timer = window.setTimeout(() => setReady(true), LOADER_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [carousel, ready]);

  // Every 7 s the middle moves on by itself, unless the mouse holds it or motion is off.
  useEffect(() => {
    if (
      (standalone && !single) ||
      !carousel ||
      held ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => setActive((current) => (current + 1) % slides.length),
      slides[active] === INTRO ? INTRO_MS : CYCLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [standalone, single, carousel, active, held, slides]);

  // The home scrolls as any page does, with no paging, but for the one
  // catch on the UI concepts (user, 2026-12-16).
  useEffect(() => {
    if (!standalone) {
      return undefined;
    }
    // Opened or reloaded, the page starts on its first screen; only coming
    // back from a case returns to where the visitor was.
    const [arrival] = performance.getEntriesByType('navigation');
    if (arrival?.type !== 'back_forward') {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
      window.scrollTo(0, 0);
    }
    const detachWash = attachWashDepth();
    const detachCatch = attachConceptsCatch();
    return () => {
      detachWash();
      detachCatch();
    };
  }, [standalone]);

  const current = slides[active] ?? slides[0];
  // The case's faces inside the cube, or its first detail, or its cover.
  const cubeDetail = current === INTRO
    ? INTRO.detail
    : standalone
    ? faces(current) ?? aiLandingDetails[current.href]?.[0] ?? { src: current.image?.src }
    : null;

  return (
    <div className={`ai-concept ai-concept--landing ai-concept--${view}${single ? ' ai-concept--single' : ''}`}>
      <section className="ai-hero">
        {carousel && !single ? (
          <canvas className="ai-hero__vortex" ref={canvasRef} aria-hidden="true" />
        ) : null}
        {carousel ? (
          <div
            className={`ai-hero__loader${ready ? ' is-done' : ''}`}
            role="status"
            aria-hidden={ready}
          >
            <span className="ai-hero__spinner" aria-hidden="true" />
            <span className="visually-hidden">Loading the cases</span>
          </div>
        ) : null}
        {/* Reached from the main site, the page keeps the site's own header;
            on the subdomain it is the home, with a header of its own. */}
        {standalone ? (
          <ConceptHeader profile={profile} pages={single} />
        ) : (
          <div className="ai-topbar">
            <div className="case-page__shell ai-topbar__shell">
              <SiteHeader profile={profile} />
            </div>
          </div>
        )}

        {/* The page's title, for screen readers and search; on screen the work leads. */}
        <h1 className="visually-hidden">{hero.title}</h1>

        <div className="ai-hero__center">
            {/* Pointed at, the cube shows an arrow on either side to step
                through the cases by hand (user, 2026-12-14). */}
            <div
              className="ai-hero__stage"
              onPointerEnter={() => setOnStage(true)}
              onPointerLeave={() => setOnStage(false)}
            >
              {carousel ? (
                <button
                  type="button"
                  className="ai-hero__arrow ai-hero__arrow--prev"
                  aria-label="Previous"
                  onClick={() => step(-1)}
                  onFocus={() => setOnStage(true)}
                  onBlur={() => setOnStage(false)}
                >
                  <ArrowIcon />
                </button>
              ) : null}
              <CubeShape
                shapeRef={shapeRef}
                className="ai-hero__shape"
                detail={cubeDetail}
                frosted={standalone}
                link={
                  carousel
                    ? {
                        href: current.href,
                        label: current === INTRO ? 'Go to experience' : `Open ${current.title}`,
                        onHold: setOnText,
                      }
                    : null
                }
              />
              {carousel ? (
                <button
                  type="button"
                  className="ai-hero__arrow ai-hero__arrow--next"
                  aria-label="Next"
                  onClick={() => step(1)}
                  onFocus={() => setOnStage(true)}
                  onBlur={() => setOnStage(false)}
                >
                  <ArrowIcon />
                </button>
              ) : null}
            </div>
            {carousel ? (
              <div
                className="ai-hero__copy"
                ref={copyRef}
                onPointerEnter={() => setOnText(true)}
                onPointerLeave={() => setOnText(false)}
                onFocus={() => setOnText(true)}
                onBlur={() => setOnText(false)}
              >
                {/* On a phone the arrows stand either side of the text, not
                    of the cube (user, 2026-12-16). */}
                <div className="ai-hero__lead">
                  {single ? (
                    <button
                      type="button"
                      className="ai-hero__arrow ai-hero__arrow--text ai-hero__arrow--prev"
                      aria-label="Previous"
                      onClick={() => step(-1)}
                    >
                      <ArrowIcon />
                    </button>
                  ) : null}
                  {/* Every slide's text, unseen, in one cell: the cell takes the
                      longest, so the cube never shifts as a two-line text gives
                      way to a three-line one (user, 2026-12-16). */}
                  <div className="ai-hero__slot">
                    {single
                      ? slides.map((slide) => (
                          <div className="ai-hero__project ai-hero__project--ghost" key={`ghost-${slide.id}`} aria-hidden="true">
                            <h2>{slide.title}</h2>
                            <p className="ai-hero__description">{slide.description}</p>
                          </div>
                        ))
                      : null}
                    <div className="ai-hero__project" key={current.id} aria-live="polite">
                      <h2>{current.title}</h2>
                      <p className="ai-hero__description">{current.description}</p>
                    </div>
                  </div>
                  {single ? (
                    <button
                      type="button"
                      className="ai-hero__arrow ai-hero__arrow--text ai-hero__arrow--next"
                      aria-label="Next"
                      onClick={() => step(1)}
                    >
                      <ArrowIcon />
                    </button>
                  ) : null}
                </div>

                {/* The introduction has no button (user, 2026-12-16); its
                    place is kept, so the cube stays put between slides. */}
                {current === INTRO ? (
                  <span className="ai-pill ai-pill--spacer" aria-hidden="true" />
                ) : (
                  <a className="ai-pill" href={current.href}>
                    View case
                  </a>
                )}
                {single ? (
                  <div className="ai-hero__dots" aria-hidden="true">
                    {slides.map((slide, index) => (
                      <span key={slide.id} className={index === active ? 'is-on' : undefined} />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
        </div>

        {standalone ? null : (
          <div className="ai-hero__foot" ref={footRef}>
            <ul className="ai-facts" aria-label={numbers.title}>
              {numbers.items.map((item) => (
                <li key={`${item.value}-${item.label}`}>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>

            <ul className="ai-tools" aria-label="Tools">
              {pipeline.tools.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {standalone && more ? (
        <>
          <AiExperience experiences={more.experiences} />
          <AiConcepts />
          <AiCases items={projects} caseStudies={caseStudies} />
          {/* The page ends on a light pink wash rising from its very bottom,
              under the game and a small footer (user, 2026-12-16). */}
          <div className="ai-end">
            <AiGame />
            <AiFooter profile={profile} />
          </div>
        </>
      ) : null}
    </div>
  );
}
