import React, { useEffect, useRef, useState } from 'react';
import { AboutSection } from '../pages/HomePage.jsx';

/*
 * What the AI subdomain's home holds below its first screen, in scroll
 * order: the work history, the Dribbble shots running past in rows, the AI
 * cases opened up with the pieces of their interface laid out, and the photo
 * game, kept behind a button since its look stands apart from the rest.
 */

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

// Three rows of shots, each its list twice over so the loop never shows a seam.
const SHOT_ROWS = 3;

export function AiShots({ shots }) {
  const rows = Array.from({ length: SHOT_ROWS }, (_, row) =>
    shots.filter((_, index) => index % SHOT_ROWS === row),
  );

  return (
    <section className="ai-more ai-more--shots" aria-label="Dribbble shots">
      <SectionTitle title="Dribbble shots">
        <a className="ai-more__link" href="/design-concepts">
          All shots →
        </a>
      </SectionTitle>
      <div className="ai-shots">
        {rows.map((row, index) => (
          <div
            key={index}
            className={`ai-shots__row${index % 2 ? ' ai-shots__row--back' : ''}`}
            style={{ '--ai-shots-time': `${row.length * 9}s` }}
          >
            <div className="ai-shots__track">
              {[...row, ...row].map((shot, at) => (
                <img
                  key={`${shot.src}-${at}`}
                  src={shot.src}
                  alt={at < row.length ? shot.alt : ''}
                  aria-hidden={at < row.length ? undefined : 'true'}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// One piece of a case's interface, cut from its screenshot like the swirl's cubes.
function Detail({ src, crop }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const [left, top, size] = crop ?? [
        (image.naturalWidth - side) / 2,
        (image.naturalHeight - side) / 2,
        side,
      ];
      canvas.width = 480;
      canvas.height = 480;
      canvas.getContext('2d').drawImage(image, left, top, size, size, 0, 0, 480, 480);
      canvas.classList.add('is-on');
    };
    image.src = src;
  }, [src, crop?.join()]);

  return <canvas className="ai-open__detail" ref={canvasRef} aria-hidden="true" />;
}

/*
 * The AI cases turned inside out: what the cubes carry, taken out and laid
 * flat — the cover large, the case's interface pieces scattered beside it.
 */
export function AiCasesOpen({ items, details }) {
  return (
    <section className="ai-more ai-more--open" aria-label="AI projects">
      <SectionTitle title="Built with AI" />
      <div className="ai-open">
        {items.map((item, index) => (
          <article key={item.id} className="ai-open__case">
            <a className="ai-open__cover" href={item.href}>
              <img src={item.image.src} alt={item.image.alt ?? ''} loading="lazy" decoding="async" />
            </a>
            <div className="ai-open__pieces">
              {(details[item.href] ?? []).slice(0, 4).map((piece, at) => (
                <Detail key={`${piece.src}-${at}`} src={piece.src} crop={piece.crop} />
              ))}
            </div>
            <div className="ai-open__copy">
              <span className="ai-open__index">{String(index + 1).padStart(2, '0')}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <a className="ai-pill" href={item.href}>
                View case
              </a>
            </div>
          </article>
        ))}
      </div>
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
