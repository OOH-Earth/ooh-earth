import { useState, lazy, Suspense } from 'react';
import MatrixLoader from '@/components/ooh/MatrixLoader';
import ErrorBoundary from '@/components/ErrorBoundary';
import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
const Globe3D = lazy(() => import('@/components/ooh/Globe3D'));
import { useLocations } from '@/hooks/useLocations';

const CORNERS = [
  'left-0 top-0 border-l border-t',
  'right-0 top-0 border-r border-t',
  'left-0 bottom-0 border-l border-b',
  'right-0 bottom-0 border-r border-b',
];

export default function GlobeSection() {
  const { markers, live } = useLocations();
  const [rip, setRip] = useState(null);

  const handleClick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setRip({ x: e.clientX - r.left, y: e.clientY - r.top, key: Date.now() });
  };

  return (
    <section
      data-tour="globe"
      onClick={handleClick}
      className="group relative isolate h-[58dvh] min-h-[360px] w-full cursor-pointer overflow-hidden border-b border-slate2/60 bg-void transition-all duration-500 hover:border-ozone/40 hover:shadow-[inset_0_0_90px_-24px_rgba(237,255,0,0.2)]"
    >
      <ErrorBoundary variant="section">
        <Suspense fallback={<MatrixLoader label="ATLAS" fullscreen={false} />}>
          <Globe3D markers={markers} activeLayers={['ads']} scrollZoom={false} />
        </Suspense>
      </ErrorBoundary>

      {/* hover scan sweep */}
      <div className="pointer-events-none absolute inset-0 z-[1000] overflow-hidden opacity-0 transition-opacity duration-500 group-hover:opacity-100">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ozone/60 to-transparent animate-scan" />
      </div>

      {/* corner registration marks */}
      {CORNERS.map((c, i) => (
        <span
          key={i}
          className={`pointer-events-none absolute z-[1001] h-5 w-5 border-slate2/40 transition-colors duration-500 group-hover:border-ozone/70 ${c}`}
        />
      ))}

      {/* click ripple */}
      {rip && (
        <span
          key={rip.key}
          className="ripple-pulse pointer-events-none absolute z-[1002] h-16 w-16 rounded-full border border-ozone"
          style={{ left: rip.x, top: rip.y }}
        />
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1003] flex items-start justify-between gap-3 px-4 py-3 md:px-5 md:py-4">
        <div className="flex flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <Globe className="h-3.5 w-3.5 shrink-0 text-ozone" />
            <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-ozone">
              // orbital atlas
            </span>
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.28em] text-dim/45 sm:inline">
              · live global atlas
            </span>
          </span>
          <span className="pl-[22px] font-mono text-[8px] uppercase tracking-[0.22em] text-dim/70">
            {markers.length} spots · {live ? 'live sync' : 'live spin'}
            <span className="hidden sm:inline"> · spot clusters</span>
          </span>
        </div>
        <Link
          to="/map"
          className="pointer-events-auto flex shrink-0 items-center gap-1.5 border border-ozone/60 bg-void/50 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ozone backdrop-blur-sm transition-all hover:bg-ozone hover:text-void active:scale-[0.97]"
        >
          Open field map
        </Link>
      </div>
    </section>
  );
}
