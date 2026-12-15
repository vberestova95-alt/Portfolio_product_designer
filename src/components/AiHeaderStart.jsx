import React, { useEffect, useRef } from 'react';
import { BrandLogo } from './BrandLogo.jsx';
import { PAGE_LINKS } from '../lib/aiPageLinks.js';
import { attachFloatingStart } from '../lib/aiPins.js';

/*
 * The AI site's logo with the home's sections beside it as plain text, on
 * every page (user, 2026-12-16): on the home the links scroll to the
 * sections, elsewhere they lead to them on the home. On the home they pin to
 * the top on a glass plate once the page scrolls (lib/aiPins.js).
 */
export function AiHeaderStart({ profile, home = false, logoClassName, logoProps = {} }) {
  const plateRef = useRef(null);

  // Only the home pins them; inner pages let them scroll away.
  useEffect(() => attachFloatingStart(plateRef.current, { float: home }), [home]);

  return (
    <div className="ai-header__start ai-header__start--plate" ref={plateRef}>
      <a className={logoClassName} href="/" {...logoProps}>
        <BrandLogo name={profile.name} />
      </a>

      <nav className="ai-header__pages" aria-label={home ? 'On this page' : 'Home sections'}>
        {PAGE_LINKS.map((link) => (
          <a key={link.href} href={home ? link.href : `/${link.href}`}>
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
