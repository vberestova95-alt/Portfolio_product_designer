/*
 * Screen-at-a-time scrolling for the AI subdomain's home: one turn of the
 * wheel or trackpad moves to the next block (or back to the last), each
 * landing at the top of the screen. A block taller than the screen scrolls
 * as usual until its own end, and only then hands on. Touch screens scroll
 * freely, with no snapping (aiConcept.css).
 *
 * attachScreenPager(getBlocks) → cleanup. `getBlocks` returns the blocks in
 * page order; it is asked on every turn, as they change with the view.
 */

// How long a move takes before the next turn can start one, in ms.
const MOVE_MS = 650;
// After a move, the trackpad's coasting is swallowed until it falls quiet
// for this long, or a fresh push comes — turns in a steady stream growing
// again rather than dying away (turns held up by a busy page arrive late and
// bunched, so they never count as one). A fixed lock let the tail of a long
// swipe slip out and scroll on inside the next block (user, 2026-11-18).
const QUIET_MS = 450;
const STREAM_MS = 60;
// A block that runs past the screen by no more than this share of it still
// counts as one screen: the wheel goes on to the next rather than scrolling
// it the last few pixels.
const OVERHANG = 0.15;
// A block up to this many screens tall still counts as one screen going up:
// it comes in from its top, rather than its last screen and then its top.
const ALMOST_ONE = 1.35;
// How much turning counts as asking for the next block.
const NUDGE = 24;

export function attachScreenPager(getBlocks) {
  if (window.matchMedia('(pointer: coarse)').matches) {
    return () => {};
  }

  let coasting = false;
  let movedAt = 0;
  let lastAt = 0;
  let lastSize = 0;
  let gathered = 0;
  let quietTimer = 0;

  function move(top, now) {
    coasting = true;
    movedAt = now;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  function spans() {
    return getBlocks()
      .filter(Boolean)
      .map((block) => {
        const rect = block.getBoundingClientRect();
        const top = rect.top + window.scrollY;
        return { top, bottom: top + rect.height };
      });
  }

  // In the phone layout the page just scrolls, whatever moves it — a wheel
  // included (a narrow window, a phone emulated on a desktop) (user,
  // 2026-12-05).
  const phone = window.matchMedia('(max-width: 760px)');

  function onWheel(event) {
    if (phone.matches || event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
      return;
    }
    const now = performance.now();
    const size = Math.abs(event.deltaY);
    const gap = now - lastAt;
    const quiet = gap > QUIET_MS;
    const fresh = gap < STREAM_MS && size > lastSize * 1.3 + 4;
    lastAt = now;
    lastSize = size;
    // While a move runs, and while the trackpad's coasting keeps coming
    // after it, turns are swallowed rather than starting another move.
    if (coasting) {
      if (now - movedAt < MOVE_MS || !(quiet || fresh)) {
        event.preventDefault();
        return;
      }
      coasting = false;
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
    const left = down ? here.bottom - (y + view) : y - here.top;
    const fits = here.bottom - here.top <= view * (1 + OVERHANG);
    if (!fits && left > 2) {
      const past = down ? y + event.deltaY > edge : y + event.deltaY < edge;
      if (past) {
        event.preventDefault();
        move(edge, now);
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

    // Going up from a little way into a block that barely overruns the
    // screen, its top comes first.
    if (!down && left > 2) {
      move(here.top, now);
      return;
    }
    const next = list[at + (down ? 1 : -1)];
    if (!next) {
      return;
    }
    // Back into a tall block, it comes to rest on that block's last screen,
    // unless it is barely taller than the screen.
    const tall = next.bottom - next.top > view * ALMOST_ONE;
    move(down || !tall ? next.top : next.bottom - view, now);
  }

  window.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    window.removeEventListener('wheel', onWheel);
    window.clearTimeout(quietTimer);
  };
}
