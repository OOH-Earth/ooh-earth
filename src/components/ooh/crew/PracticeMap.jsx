import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';

// A tiny practice map on SAMPLE data. It makes no network request, never asks
// for the visitor's location and creates no record. Completing its three steps
// (select a marker, filter by type, switch map/list view) reports back once.
const SAMPLE = [
  { id: 's1', title: 'Sample billboard A', type: 'billboard', x: 18, y: 22 },
  { id: 's2', title: 'Sample bus shelter B', type: 'transit', x: 44, y: 38 },
  { id: 's3', title: 'Sample digital screen C', type: 'digital', x: 70, y: 20 },
  { id: 's4', title: 'Sample billboard D', type: 'billboard', x: 78, y: 46 },
  { id: 's5', title: 'Sample bus shelter E', type: 'transit', x: 26, y: 48 },
];
const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'billboard', label: 'Billboards' },
  { id: 'transit', label: 'Transit' },
  { id: 'digital', label: 'Screens' },
];

export default function PracticeMap({ onComplete, alreadyEarned }) {
  const [selected, setSelected] = useState(null);
  const [type, setType] = useState('all');
  const [view, setView] = useState('map');
  const [done, setDone] = useState({ select: false, filter: false, view: false });
  const reported = useRef(false);

  const shown = SAMPLE.filter((s) => type === 'all' || s.type === type);
  const chosen = SAMPLE.find((s) => s.id === selected);

  useEffect(() => {
    if (done.select && done.filter && done.view && !reported.current) {
      reported.current = true;
      onComplete(done);
    }
  }, [done, onComplete]);

  const pick = (id) => {
    setSelected(id);
    setDone((d) => ({ ...d, select: true }));
  };
  const filter = (id) => {
    setType(id);
    if (id !== 'all') setDone((d) => ({ ...d, filter: true }));
  };
  const switchView = (v) => {
    setView(v);
    if (v === 'list') setDone((d) => ({ ...d, view: true }));
  };

  const steps = [
    { key: 'select', text: 'Select a marker to open its card.' },
    { key: 'filter', text: 'Filter the map by type.' },
    { key: 'view', text: 'Switch from the map to the list of the same records.' },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_260px]">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ozone">
          Practice map · sample data
        </p>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          {TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={type === t.id}
              onClick={() => filter(t.id)}
              className={`min-h-11 border px-3 font-mono text-[12px] uppercase tracking-[0.12em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone ${
                type === t.id
                  ? 'border-ozone bg-ozone/15 text-ozone'
                  : 'border-slate2 text-silver/90'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-2 flex gap-2" role="group" aria-label="View">
          {['map', 'list'].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => switchView(v)}
              className={`min-h-11 border px-4 font-mono text-[12px] uppercase tracking-[0.12em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone ${
                view === v ? 'border-ozone bg-ozone/15 text-ozone' : 'border-slate2 text-silver/90'
              }`}
            >
              {v === 'map' ? 'Map view' : 'List view'}
            </button>
          ))}
        </div>

        {view === 'map' ? (
          <div className="mt-3 border border-slate2 bg-black/40">
            <svg viewBox="0 0 100 60" className="block w-full" role="group" aria-label="Sample map">
              <g stroke="currentColor" className="text-slate2" strokeWidth="0.3">
                {[10, 20, 30, 40, 50].map((y) => (
                  <line key={y} x1="0" y1={y} x2="100" y2={y} />
                ))}
                {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="60" />
                ))}
              </g>
              {shown.map((s) => (
                <g key={s.id}>
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={selected === s.id ? 3.4 : 2.4}
                    className={selected === s.id ? 'fill-flare' : 'fill-ozone'}
                  />
                </g>
              ))}
            </svg>
            {/* Real buttons over the markers keep them keyboard operable with 44px targets. */}
            <ul className="flex flex-wrap gap-2 border-t border-slate2 p-2">
              {shown.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => pick(s.id)}
                    aria-pressed={selected === s.id}
                    className="min-h-11 border border-slate2 px-3 text-left text-[13px] text-silver/90 hover:border-ozone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone aria-pressed:border-flare"
                  >
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-slate2/50 border border-slate2">
            {shown.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => pick(s.id)}
                  aria-pressed={selected === s.id}
                  className="flex min-h-11 w-full items-center justify-between px-3 text-left text-[14px] text-silver/90 hover:bg-ozone/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ozone"
                >
                  <span>{s.title}</span>
                  <span className="font-mono text-[11px] uppercase text-silver/60">{s.type}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div
          className="mt-3 min-h-[3.5rem] border border-slate2/60 p-3 text-[14px] text-silver/90"
          aria-live="polite"
        >
          {chosen ? (
            <>
              <strong className="text-silver">{chosen.title}</strong> — a {chosen.type} record on
              the sample map. Real records show a photo, status and directions.
            </>
          ) : (
            'No marker selected.'
          )}
        </div>
      </div>

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ozone">Checklist</p>
        <ol className="mt-3 space-y-2">
          {steps.map((s) => (
            <li key={s.key} className="flex items-start gap-2 text-[14px] text-silver/90">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border ${
                  done[s.key] ? 'border-ozone bg-ozone text-void' : 'border-slate2'
                }`}
              >
                {done[s.key] && <Check className="h-3.5 w-3.5" />}
              </span>
              <span>
                {s.text}
                <span className="sr-only">{done[s.key] ? ' Done.' : ' Not done yet.'}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13px] leading-relaxed text-silver/70">
          This is a creative practice run on sample data. It is not a safety qualification and gives
          no permission to access or alter any site. Nothing is created and your location is not
          used.
          {alreadyEarned && ' You have already earned this medal; you can still practise.'}
        </p>
      </div>
    </div>
  );
}
