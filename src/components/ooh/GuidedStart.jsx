import { useState } from 'react';
import { useWalkthrough } from '@/lib/walkthroughContext';

// Optional first-visit invitation. Inline (not a modal), so it cannot compete with the tour, the
// menu or any sign-in dialog. It never opens a camera, asks for location, navigates or submits:
// "Show me around" only starts the existing Home tour, and either choice just remembers that the
// invitation was answered. The tour stays available from the menu and the header Tour button.
export const GUIDED_START_KEY = 'ooh_guided_start_v1';

function readAnswered() {
  try {
    return localStorage.getItem(GUIDED_START_KEY) === '1';
  } catch {
    return false; // storage blocked: the card shows again next load, which is harmless
  }
}
function rememberAnswered() {
  try {
    localStorage.setItem(GUIDED_START_KEY, '1');
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
}

export default function GuidedStart() {
  const { startTour } = useWalkthrough();
  const [answered, setAnswered] = useState(readAnswered);
  if (answered) return null;
  const answer = (tour) => {
    rememberAnswered();
    setAnswered(true);
    if (tour) startTour();
  };
  return (
    <section
      aria-label="Guided start"
      data-testid="guided-start"
      className="mx-auto w-full max-w-xl px-4 pb-4 md:px-0"
    >
      <div className="border border-slate2 bg-card p-4">
        <p className="font-display text-[14px] font-semibold text-silver">New here?</p>
        <p className="mt-1 text-[13px] text-dim">
          A short tour shows where to look: the map, the scanner and when you need an account.
          Browsing never needs one.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => answer(true)}
            className="min-h-[44px] bg-ozone px-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-void hover:bg-flare"
          >
            Show me around
          </button>
          <button
            type="button"
            onClick={() => answer(false)}
            className="min-h-[44px] border border-slate2 px-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-silver hover:border-ozone hover:text-ozone"
          >
            Explore on my own
          </button>
        </div>
      </div>
    </section>
  );
}
