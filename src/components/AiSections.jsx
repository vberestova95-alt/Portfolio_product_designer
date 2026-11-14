import React, { useEffect, useRef, useState } from 'react';
import { attachShotField } from '../lib/aiShotField.js';
import { AboutSection } from '../pages/HomePage.jsx';
import { WorkList } from './AiConcept.jsx';

/*
 * What the AI subdomain's home holds below its first screen, a screen each,
 * in scroll order: the work history, the UI concepts drifting over a bulge,
 * every case as a list, and the photo game, kept behind a button since its
 * look stands apart from the rest.
 */

// Squares cut from the Dribbble shots (lib/aiShotField.js lays them out).
const CONCEPT_TILES = Object.values(
  import.meta.glob('../assets/concepts/tiles/*.webp', { eager: true, import: 'default' }),
);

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
    <section className="ai-more ai-more--experience" aria-label="Experience">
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

  useEffect(() => attachShotField(canvasRef.current, { photos: CONCEPT_TILES }), []);

  return (
    <section className="ai-more ai-more--concepts" aria-label="UI concepts">
      <h2 className="ai-concepts__title">UI concepts</h2>
      <canvas className="ai-concepts__field" ref={canvasRef} aria-hidden="true" />
      <a className="ai-pill ai-concepts__link" href="/design-concepts">
        All concepts
      </a>
    </section>
  );
}

// Every case, as the list the switch shows.
export function AiCases({ items }) {
  return (
    <section className="ai-more ai-more--cases" aria-label="Cases">
      <SectionTitle title="Cases" />
      <WorkList items={items} />
    </section>
  );
}

// The photo game from the main site, opened only on request.
export function AiGame() {
  const [open, setOpen] = useState(false);

  return (
    <section className="ai-more ai-more--game" aria-label="A game">
      {open ? (
        <div className="ai-game">
          <AboutSection />
        </div>
      ) : (
        <div className="ai-game__offer">
          <h2>Got a minute?</h2>
          <p>A small puzzle with my film photos: turn the pieces until every picture is whole.</p>
          <button type="button" className="ai-pill" onClick={() => setOpen(true)}>
            Look, play
          </button>
        </div>
      )}
    </section>
  );
}
