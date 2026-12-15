import React from 'react';
import { PrivacyLinks } from './ConsentBanner.jsx';
import { ContactLink } from './ContactLink.jsx';
import '../styles/aiConcept.css';

/*
 * The AI site's small footer: the name and year, the contacts and the privacy
 * links in one quiet line, on the blue-lilac-pink wash the pages end on
 * (user, 2026-12-16). The home lays it under its game; every other page ends
 * on it in place of the big dark footer (components/SiteFooter).
 */
export function AiFooter({ profile }) {
  return (
    <footer className="ai-foot">
      <span className="ai-foot__name">
        © {new Date().getFullYear()} {profile.name}
      </span>
      <nav className="ai-foot__links" aria-label="Contacts">
        {profile.contacts.map((contact) => (
          <ContactLink key={contact.label} contact={contact} />
        ))}
      </nav>
      <PrivacyLinks />
    </footer>
  );
}

// A page's end: the wash with the small footer at its foot.
export function AiPageEnd({ profile }) {
  return (
    <div className="ai-end ai-end--page">
      <AiFooter profile={profile} />
    </div>
  );
}
