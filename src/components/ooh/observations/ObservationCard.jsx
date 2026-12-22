import { Camera, Lock, MapPin, Sparkles } from 'lucide-react';
import { categoriesFor } from '@/lib/observations/taxonomy';
import { DOMAIN_COPY } from './observationRuntime';

const fmt = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { dateStyle: 'medium' });
};

// Pattern from EcologyPortal's ObservationCard: one bordered row with a status line, a photo
// count, and a short note. No image is rendered in this mock (nothing is uploaded).
export default function ObservationCard({ item, mine = false }) {
  const copy = DOMAIN_COPY[item.domain];
  const cat = categoriesFor(item.domain).find((c) => c.value === item.category);
  const approx = item.public_position === 'approximate' && item.public_cell;
  return (
    <article
      data-testid="observation-card"
      className="border-b border-slate2/40 px-4 py-3 text-left"
      aria-label={`${cat?.label ?? 'Observation'}, ${fmt(item.observed_at)}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-[14px] font-semibold text-silver">
          {cat?.label ?? 'Observation'}
        </h3>
        {mine && (
          <span
            data-testid="status-pill"
            className="border border-ozone/60 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-ozone"
          >
            {item.status === 'pending' ? 'Pending review (simulated)' : item.status}
          </span>
        )}
        {item.ai_assisted || item.ai_suggestion ? (
          <span className="inline-flex items-center gap-1 border border-slate2 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-dim">
            <Sparkles className="h-3 w-3" aria-hidden="true" /> Suggested by AI. Not verified.
          </span>
        ) : null}
      </div>
      <p className="mt-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-dim">
        <Camera className="h-3 w-3" aria-hidden="true" /> {item.photo_count} photo
        {item.photo_count === 1 ? '' : 's'} · {fmt(item.observed_at)}
      </p>
      {item.note ? (
        <p className="mt-2 break-words text-[13px] text-silver/85">{item.note}</p>
      ) : null}
      {item.note_withheld ? (
        <p className="mt-2 text-[12px] italic text-dim">
          Note not shown publicly. Free text stays private to the contributor and moderators.
        </p>
      ) : null}
      <p className="mt-2 flex items-center gap-1.5 text-[12px] text-dim">
        {approx ? (
          <>
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Approximate area, about{' '}
            {Math.round(item.public_cell.size_m.north_south)} m across
          </>
        ) : (
          <>
            <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Location kept private
          </>
        )}
      </p>
      <p className="mt-1 text-[11px] text-dim/80">{copy.cardNote}</p>
    </article>
  );
}
