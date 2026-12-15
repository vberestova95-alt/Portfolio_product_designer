import React, { useEffect, useRef } from 'react';
import { BrandLogo } from './BrandLogo.jsx';
import { NavMenu } from './NavMenu.jsx';
import { attachPinnedHeader } from '../lib/pinnedHeader.js';
import { AiHeaderStart } from './AiHeaderStart.jsx';

// On the AI site, on a wide screen, the logo and links simply scroll away and
// the contacts' plate stays pinned at the top (user, 2026-12-16): the bar
// that comes back on scroll up is a phone's only.
const AI_SITE = import.meta.env.VITE_AI_ONLY === 'true';
const AI_PINS_MIN_WIDTH = 761;

/*
 * Top bar for the internal pages. The home page carries the same information
 * inside its hero panel, so it does not use this. It scrolls away with the
 * page and comes back as a bar on scroll up (lib/pinnedHeader.js).
 */
export function SiteHeader({ profile, brandHref = '/', showReturnHome = true }) {
  const headerRef = useRef(null);

  useEffect(() => {
    if (AI_SITE && window.matchMedia(`(min-width: ${AI_PINS_MIN_WIDTH}px)`).matches) {
      return undefined;
    }
    return attachPinnedHeader(headerRef.current);
  }, []);

  return (
    <header className="site-topbar" ref={headerRef}>
      {AI_SITE ? (
        <AiHeaderStart
          profile={profile}
          logoClassName="site-topbar__brand"
          logoProps={{ href: brandHref, 'data-return-home': showReturnHome ? '' : undefined }}
        />
      ) : (
        <a
          className="site-topbar__brand"
          href={brandHref}
          data-return-home={showReturnHome ? '' : undefined}
        >
          <BrandLogo name={profile.name} />
        </a>
      )}

      <NavMenu
        contacts={profile.contacts}
        email={profile.email}
        telegram={profile.telegram}
        siteNav={showReturnHome}
        className="nav-menu--ink"
      />
    </header>
  );
}
