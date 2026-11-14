/*
 * Screen-at-a-time scrolling for the AI subdomain's home: one turn of the
 * wheel or trackpad moves to the next block (or back to the last), each
 * landing at the top of the screen. A block taller than the screen scrolls
 * as usual until its own end, and only then hands on. Touch screens keep
 * the browser's own snapping (aiConcept.css), which follows a swipe better.
 *
 * attachScreenPager(getBlocks) → cleanup. `getBlocks` returns the blocks in
 * page order; it is asked on every turn, as they change with the view.
 */

// How long a move takes before the next turn can start one, in ms.
const MOVE_MS = 650;
// While the trackpad keeps coasting, each of its turns holds the lock this long.
const COAST_MS = 120;
// A block up to this many screens tall still counts as one screen going up:
// it comes in from its top, rather than its last screen and then its top.
const ALMOST_ONE = 1.35;
// How much turning counts as asking for the next block.
const NUDGE = 24;

export function attachScreenPager(getBlocks) {
  if (window.matchMedia('(pointer: coarse)').matches) {
    return () => {};
  }

  let lockedUntil = 0;
  let gathered = 0;
  let quietTimer = 0;

  function spans() {
    return getBlocks()
      .filter(Boolean)
      .map((block) => {
        const rect = block.getBoundingClientRect();
        const top = rect.top + window.scrollY;
        return { top, bottom: top + rect.height };
      });
  }

  function onWheel(event) {
    if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
      return;
    }
    const now = performance.now();
    // While a move runs, and while the trackpad's coasting keeps coming
    // after it, turns are swallowed rather than starting another move.
    if (now < lockedUntil) {
      event.preventDefault();
      lockedUntil = Math.max(lockedUntil, now + COAST_MS);
      return;
    }

    const list = spans();
    const y = window.scrollY;
    const view = window.innerHeight;
    const down = event.deltaY > 0;
    // The block the screen is in: the last one whose top it has reached.
    let at = 0;
    list.forEach((span, index) => {
      if (span.top <= y + 2) {
        at = index;
      }
    });
    const here = list[at];
    if (!here) {
      return;
    }
    // Inside a tall block, the wheel scrolls it until its edge is reached,
    // and a turn that would run past the edge stops on it, so the page never
    // drifts out of step with its screens.
    const edge = down ? here.bottom - view : here.top;
    const inside = down ? y + view < here.bottom - 2 : y > here.top + 2;
    if (inside) {
      const past = down ? y + event.deltaY > edge : y + event.deltaY < edge;
      if (past) {
        event.preventDefault();
        lockedUntil = now + MOVE_MS;
        window.scrollTo({ top: edge, behavior: 'smooth' });
      }
      return;
    }

    event.preventDefault();
    gathered += event.deltaY;
    window.clearTimeout(quietTimer);
    quietTimer = window.setTimeout(() => {
      gathered = 0;
    }, 160);
    if (Math.abs(gathered) < NUDGE) {
      return;
    }
    gathered = 0;

    const next = list[at + (down ? 1 : -1)];
    if (!next) {
      return;
    }
    // Back into a tall block, it comes to rest on that block's last screen,
    // unless it is barely taller than the screen.
    const tall = next.bottom - next.top > view * ALMOST_ONE;
    const target = down || !tall ? next.top : next.bottom - view;
    lockedUntil = now + MOVE_MS;
    window.scrollTo({ top: target, behavior: 'smooth' });
  }

  window.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    window.removeEventListener('wheel', onWheel);
    window.clearTimeout(quietTimer);
  };
}
