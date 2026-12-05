/*
 * The ways to reach me on the AI subdomain, the same as the main site's
 * (vberestova.com: the CV, LinkedIn and email), and the privacy page, which
 * the one-screen home has no footer to carry. No Dribbble (user,
 * 2026-12-05). Shown in the header, and on a phone in the bottom bar's menu
 * (components/EffectsPanel).
 */
export function aiContacts(profile) {
  const linkedin = profile.contacts.find((contact) => contact.label === 'LinkedIn')?.href;
  const cv = profile.contacts.find((contact) => contact.label === 'CV')?.href;
  return [
    cv ? { key: 'cv', label: 'CV', href: cv } : null,
    linkedin ? { key: 'linkedin', label: 'LinkedIn', href: linkedin } : null,
    { key: 'email', label: 'Email', href: `mailto:${profile.email}` },
    { key: 'privacy', label: 'Privacy', href: '/privacy' },
  ].filter(Boolean);
}
