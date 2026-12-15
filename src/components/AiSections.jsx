import React, { useEffect, useRef, useState } from 'react';
import { attachAiCube } from '../lib/aiCube.js';
import { Lightbox } from './Lightbox.jsx';
import { attachShotField } from '../lib/aiShotField.js';
import { AboutSection } from '../pages/HomePage.jsx';
import { WorkList } from './AiConcept.jsx';

/*
 * What the AI subdomain's home holds below its first screen, a screen each,
 * in scroll order: the work history, the UI concepts drifting over a bulge,
 * every case as a list, and the photo game, kept inside an open cube since
 * its look stands apart from the rest.
 */

// How many of the cursor's balls fill the cube to the brim.
// How often a tap's pour drops a ball into the cube, in ms.
const POUR_TAP_MS = 70;
const CUP_BALLS = 40;

// Squares cut from the Dribbble shots (lib/aiShotField.js lays them out),
// each with its whole shot, which a click opens (user, 2026-12-16).
const TILE_FILES = import.meta.glob('../assets/concepts/tiles/*.webp', {
  eager: true,
  import: 'default',
});
const SHOT_FILES = import.meta.glob('../assets/concepts/*.{png,jpg,webp}', {
  eager: true,
  import: 'default',
});
const shotName = (path) => path.split('/').pop().replace(/\.\w+$/, '');
const CONCEPTS = Object.entries(TILE_FILES).map(([path, tile]) => {
  const name = shotName(path);
  const whole = Object.entries(SHOT_FILES).find(([shot]) => shotName(shot) === name)?.[1];
  return { tile, src: whole ?? tile, alt: `UI concept: ${name.replace(/-/g, ' ')}` };
});

function SectionTitle({ title, children = null }) {
  return (
    <header className="ai-more__head">
      <h2>{title}</h2>
      {children}
    </header>
  );
}

export function AiExperience({ experiences }) {
  return (
    <section className="ai-more ai-more--experience" id="experience" aria-label="Experience">
      <SectionTitle title="Experience" />
      <ul className="ai-jobs">
        {experiences.map((item) => (
          <li key={item.id} className="ai-jobs__row">
            <div className="ai-jobs__who">
              <h3>{item.company}</h3>
              <p>
                {item.role}
                <span className="ai-jobs__period">{item.period}</span>
              </p>
            </div>
            <p className="ai-jobs__what">{item.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The concepts as an endless field, the section's name set large beneath it.
export function AiConcepts() {
  const canvasRef = useRef(null);
  const [open, setOpen] = useState(null);

  useEffect(
    () =>
      attachShotField(canvasRef.current, {
        photos: CONCEPTS.map((concept) => concept.tile),
        onPick: (index) => setOpen(CONCEPTS[index]),
      }),
    [],
  );

  return (
    <section className="ai-more ai-more--concepts" aria-label="UI concepts" data-no-wake>
      <h2 className="ai-concepts__title">UI concepts</h2>
      <canvas className="ai-concepts__field" ref={canvasRef} aria-hidden="true" />
      {open ? <Lightbox src={open.src} alt={open.alt} onClose={() => setOpen(null)} /> : null}
      <a className="ai-pill ai-concepts__link" href="/design-concepts">
        All concepts
      </a>
    </section>
  );
}

// Every case, as the list the switch shows.
export function AiCases({ items, caseStudies }) {
  return (
    <section className="ai-more ai-more--cases" id="cases" aria-label="Cases">
      <SectionTitle title="Cases" />
      <WorkList items={items} caseStudies={caseStudies} />
    </section>
  );
}

/*
 * The photo game from the main site, opened only on request (user,
 * 2026-11-18): the cube from the top of the page with its lid off. A click,
 * a tap or a key pours it full of mercury, a ball at a time, and once it is
 * full the game opens, already counting. The cursor's mercury that used to
 * pour into it is gone (user, 2026-12-16).
 */
export function AiGame() {
  const [open, setOpen] = useState(false);
  const cupRef = useRef(null);
  const canvasRef = useRef(null);
  const landRef = useRef(null);
  const pourRef = useRef(0);
  // A touch screen has no cursor to hold over the cube: a tap pours it full.
  const [touch] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches,
  );

  useEffect(() => {
    if (open) {
      return undefined;
    }
    const canvas = canvasRef.current;
    const detach = attachAiCube(canvas, { frosted: true, open: true });
    let balls = 0;
    let timer = 0;
    const land = () => {
      if (balls >= CUP_BALLS) {
        return;
      }
      balls += 1;
      canvas.dispatchEvent(new CustomEvent('cube:fill', { detail: balls / CUP_BALLS }));
      if (balls === CUP_BALLS) {
        // A moment brim-full before the game opens.
        timer = window.setTimeout(() => setOpen(true), 700);
      }
    };
    landRef.current = land;
    return () => {
      landRef.current = null;
      window.clearTimeout(timer);
      window.clearInterval(pourRef.current);
      pourRef.current = 0;
      detach();
    };
  }, [open]);

  return (
    <section className="ai-more ai-more--game" aria-label="A game">
      {open ? (
        <div className="ai-game" data-no-wake>
          <AboutSection playing light />
        </div>
      ) : (
        <div className="ai-game__offer">
          <h2>Got a minute?</h2>
          <p>
            A small puzzle with my film photos: turn the pieces until every picture is whole.{' '}
            {touch ? 'Tap the cube to fill it with mercury and play.' : 'Click the cube to fill it with mercury and play.'}
          </p>
          <button
            type="button"
            className="ai-game__cup"
            ref={cupRef}
            aria-label="Play the photo puzzle"
            onClick={() => {
              // A click or a tap pours the cube full, a ball at a time, and
              // the game opens only once it brims — on any screen (user,
              // 2026-12-05).
              if (!pourRef.current) {
                pourRef.current = window.setInterval(() => landRef.current?.(), POUR_TAP_MS);
              }
            }}
          >
            <canvas className="ai-game__canvas" ref={canvasRef} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
