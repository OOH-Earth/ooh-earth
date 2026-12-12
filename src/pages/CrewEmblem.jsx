import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';
import EmblemEditor from '@/components/ooh/crew/EmblemEditor';
import PracticeMap from '@/components/ooh/crew/PracticeMap';
import {
  MEDAL_ID,
  MEDAL_NAME,
  awardFirstPerspective,
  loadState,
  resetEmblem,
  saveState,
} from '@/lib/crewIdentity';

const LABEL = 'font-mono text-[11px] uppercase tracking-[0.25em] text-ozone';
const H2 = 'font-display text-2xl font-bold leading-snug text-silver md:text-3xl';
const BODY = 'max-w-[68ch] text-[16px] leading-[1.7] text-silver/90';

function MedalGlyph({ earned }) {
  // Original abstract medal: a hex ring around a crossed meridian mark.
  return (
    <svg
      viewBox="0 0 64 64"
      width="72"
      height="72"
      role="img"
      aria-label={earned ? `${MEDAL_NAME} medal, earned` : `${MEDAL_NAME} medal, not yet earned`}
      className={earned ? 'text-ozone' : 'text-silver/60'}
    >
      <polygon
        points="32,4 56,18 56,46 32,60 8,46 8,18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path d="M32 14V50M14 32H50" stroke="currentColor" strokeWidth="2" fill="none" />
      <circle
        cx="32"
        cy="32"
        r="9"
        fill={earned ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="3"
      />
    </svg>
  );
}

export default function CrewEmblem() {
  const [{ state, persisted }, setStore] = useState(() => loadState());

  // Every change goes through the functional form so it always builds on the latest state.
  const apply = useCallback((fn) => setStore((cur) => saveState(fn(cur.state))), []);
  const onEmblem = (emblem) => apply((st) => ({ ...st, emblem }));
  const onReset = () => apply((st) => resetEmblem(st));
  const onComplete = useCallback(
    (completed) => apply((st) => awardFirstPerspective(st, completed)),
    [apply],
  );

  const earned = !!state.medals[MEDAL_ID];
  const earnedOn = earned ? new Date(state.medals[MEDAL_ID]).toLocaleDateString() : null;

  return (
    <div className="relative bg-void">
      <Nav />
      <main className="px-5 pb-16 pt-28 md:px-8">
        <header className="max-w-3xl">
          <span className={LABEL}>// Creative experience</span>
          <h1 className="mt-3 font-display text-4xl font-bold leading-[1.08] tracking-[-0.02em] text-silver md:text-5xl">
            Make your crew emblem.
          </h1>
          <p className={`${BODY} mt-4`}>
            Design an abstract emblem, try a short practice map, and earn one medal that unlocks an
            extra pattern. It is a creative experience: it has no effect on your account, your
            records or what you can access.
          </p>
          <p
            data-testid="storage-note"
            className="mt-3 border border-slate2/60 px-3 py-2 text-[14px] text-silver/80"
          >
            {persisted
              ? 'Saved on this device only. Nothing here is sent anywhere or shown to other people.'
              : 'Your browser is blocking storage, so changes last only until you close or reload this page. Nothing is sent anywhere.'}
          </p>
        </header>

        <section aria-labelledby="emblem-h" className="mt-12 border-t border-slate2/40 pt-8">
          <h2 id="emblem-h" className={H2}>
            1. Your emblem
          </h2>
          <div className="mt-6">
            <EmblemEditor state={state} onChange={onEmblem} onReset={onReset} />
          </div>
        </section>

        <section aria-labelledby="practice-h" className="mt-12 border-t border-slate2/40 pt-8">
          <h2 id="practice-h" className={H2}>
            2. Practice map
          </h2>
          <p className={`${BODY} mt-3`}>
            Three small moves you will use on the real{' '}
            <Link to="/map" className="text-ozone underline underline-offset-2">
              map
            </Link>
            : open a record, filter by type, and switch between map and list.
          </p>
          <div className="mt-6">
            <PracticeMap onComplete={onComplete} alreadyEarned={earned} />
          </div>
        </section>

        <section aria-labelledby="medal-h" className="mt-12 border-t border-slate2/40 pt-8">
          <h2 id="medal-h" className={H2}>
            3. Your medal
          </h2>
          <div className="mt-6 flex flex-wrap items-center gap-5" data-testid="medal-panel">
            <MedalGlyph earned={earned} />
            <div className="max-w-[56ch]" role="status">
              <p className="font-mono text-[13px] uppercase tracking-[0.15em] text-silver">
                {MEDAL_NAME} — {earned ? `earned ${earnedOn}` : 'not earned yet'}
              </p>
              <p className="mt-1 text-[15px] leading-relaxed text-silver/85">
                {earned
                  ? 'The Meridian pattern is now available in the emblem editor above.'
                  : 'Earned by finishing all three steps of the practice map. Unlocks the Meridian emblem pattern.'}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-silver/65">
                Personal progress on this device. It is not a verified public achievement and grants
                nothing beyond that pattern.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
