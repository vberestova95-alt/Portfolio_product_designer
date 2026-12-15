/*
 * The AI site's header on a wide screen (user, 2026-12-16): at the top of a
 * page the logo and the page links are plain text; once the page scrolls they
 * pin to the top left on a glass plate (the contacts' plate's look,
 * .fx-panel__bar), level with the contacts' plate pinned top right
 * (EffectsPanel, which keeps to the top while html.ai-pins is set).
 */
const FLOAT_MIN_WIDTH = 761;
const FLOAT_SCROLL = 24;
// Half the plate's height: its middle stays on the logo's line.
const HALF_PLATE = 25;

// `float: false` (the inner pages, user 2026-12-16): the logo and links
// scroll away with the page; only the contacts' plate stays pinned.
export function attachFloatingStart(plate, { float: floats = true } = {}) {
  if (!plate || typeof window === 'undefined') {
    return undefined;
  }
  const wide = window.matchMedia(`(min-width: ${FLOAT_MIN_WIDTH}px)`);
  const root = document.documentElement;
  root.classList.add('ai-pins');
  if (!floats) {
    return () => root.classList.remove('ai-pins');
  }
  let floating = false;
  let frame = 0;

  function place() {
    frame = 0;
    const float = wide.matches && window.scrollY > FLOAT_SCROLL;
    if (!floating) {
      // Where it stands in the header, for the pinned plate to keep.
      const box = plate.getBoundingClientRect();
      plate.style.setProperty('--start-left', `${box.left}px`);
      plate.style.setProperty('--start-top', `${box.top + window.scrollY + box.height / 2 - HALF_PLATE}px`);
    }
    if (float === floating) {
      return;
    }
    const before = plate.getBoundingClientRect();
    floating = float;
    plate.classList.toggle('is-floating', float);
    plate.classList.toggle('fx-panel__bar', float);
    const after = plate.getBoundingClientRect();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const dx = before.left - after.left;
      const dy = before.top + before.height / 2 - (after.top + after.height / 2);
      plate.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
        duration: 520,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      });
    }
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(place);
  };

  place();
  document.fonts?.ready.then(schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  wide.addEventListener('change', schedule);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    wide.removeEventListener('change', schedule);
    plate.classList.remove('is-floating', 'fx-panel__bar');
    root.classList.remove('ai-pins');
  };
}
