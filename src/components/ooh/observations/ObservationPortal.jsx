import { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera } from 'lucide-react';
import PortalShell from '@/components/ooh/map/PortalShell';
import { useAuth } from '@/lib/AuthContext';
import { categoriesFor } from '@/lib/observations/taxonomy';
import ObservationCapture from './ObservationCapture';
import ObservationCard from './ObservationCard';
import { backend, DOMAIN_COPY, SANDBOX_MODERATOR, errorMessage } from './observationRuntime';

// Wildlife / Pollution portal. Same shell as Adbusting (PortalShell: map, list, filter tags,
// search, capture button). Differences, on purpose:
//  - no seeded or fake records: an empty list is shown as empty;
//  - wildlife has NO map markers (its public position is hidden);
//  - a "My submissions" filter shows the creator's own pending entries.
export default function ObservationPortal({ domain }) {
  const copy = DOMAIN_COPY[domain];
  const { user } = useAuth();
  const ctx = useMemo(
    () => (user?.id ? { userId: String(user.id), role: user.role } : null),
    [user?.id, user?.role],
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [captureOpen, setCaptureOpen] = useState(false);
  const [tick, setTick] = useState(0);
  // Session boundary: signing out (or switching account) drops the previous user's demo entries
  // and their exact coordinates from this tab's memory.
  useEffect(() => {
    backend.switchUser(ctx?.userId ?? null);
    setTick((t) => t + 1);
  }, [ctx]);

  const data = useMemo(() => {
    void tick;
    try {
      return {
        pub: backend.listPublic(domain),
        mine: ctx ? backend.listMine(ctx, domain) : [],
        error: '',
      };
    } catch (e) {
      return { pub: [], mine: [], error: errorMessage(e?.code) };
    }
  }, [domain, ctx, tick]);

  const loadError = data.error;
  const labelFor = (v) => categoriesFor(domain).find((c) => c.value === v)?.label ?? v;
  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const showingMine = filter === 'mine';
  const base = showingMine ? data.mine : data.pub;
  const q = query.trim().toLowerCase();
  const items = base.filter(
    (r) =>
      (showingMine || filter === 'all' || r.category === filter) &&
      (!q || `${r.note} ${r.category} ${labelFor(r.category)}`.toLowerCase().includes(q)),
  );

  const counts = {};
  data.pub.forEach((r) => (counts[r.category] = (counts[r.category] || 0) + 1));
  const filterTags = [
    { value: 'all', label: 'All', count: data.pub.length },
    ...categoriesFor(domain)
      .filter((c) => counts[c.value])
      .map((c) => ({ ...c, count: counts[c.value] })),
    { value: 'mine', label: 'My submissions', count: data.mine.length },
  ];

  // Only coarse-cell centres ever reach the map, and only for records that are approved, allowed
  // to display, and set to approximate. Wildlife never has any.
  const markers = showingMine
    ? []
    : items
        .filter((r) => r.public_position === 'approximate' && r.public_cell)
        .map((r) => ({
          id: r.id,
          title: labelFor(r.category),
          type: 'other',
          address: '',
          lat: r.public_cell.lat,
          lng: r.public_cell.lng,
          image: null,
          link: '',
          status: 'approved', // approval is not verification; the map must not say "verified"
          status_updated_at: null,
          created_by_id: null,
          created_date: null,
        }));

  const approveFirstPending = () => {
    const first = data.mine.find((r) => r.status === 'pending');
    if (first) {
      backend.moderate(SANDBOX_MODERATOR, first.id, 'approved');
      refresh();
    }
  };

  const mapActions = (
    <div className="absolute right-3 top-3 z-[1000] flex gap-1.5">
      <button
        onClick={() => setCaptureOpen(true)}
        className="flex min-h-[44px] items-center gap-1.5 border border-ozone bg-ozone px-2.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-void transition-colors hover:border-flare hover:bg-flare"
      >
        <Camera className="h-3.5 w-3.5" aria-hidden="true" />{' '}
        <span className="hidden sm:inline">{copy.addLabel}</span>
        <span className="sm:hidden">Add</span>
      </button>
    </div>
  );

  return (
    <>
      <PortalShell
        title={copy.title}
        accent={copy.accent}
        activeLayers={[]}
        markers={markers}
        results={items}
        loading={false}
        query={query}
        setQuery={setQuery}
        filterTags={filterTags}
        filterValue={filter}
        onFilterChange={setFilter}
        onRefresh={refresh}
        mapActions={mapActions}
        banner={
          <div
            role="note"
            data-testid="sandbox-banner"
            className="border-b border-slate2/40 bg-card px-4 py-1.5 font-mono text-[10px] font-bold uppercase leading-snug tracking-[0.15em] text-ozone md:px-8"
          >
            // Sandbox preview · simulated · synthetic demo data · nothing is uploaded or sent
          </div>
        }
        // Clears the 18px STAGE edge tab on BACKUP builds (and is harmless elsewhere).
        sidebarClassName="pl-2"
        accentTextColor={`var(--obs-accent-${domain})`}
        reflowControls
        // No platform promotional/"verified records" ticker and no live PM2.5 panel by default:
        // neither belongs to these simulated reports.
        globeOptions={{ showFieldStats: false, airDefaultOpen: false, readableBands: true }}
        renderCard={(item) => <ObservationCard key={item.id} item={item} mine={showingMine} />}
        listHeader={
          <div
            data-testid="sandbox-info"
            className="space-y-2 border-b border-slate2/40 px-4 py-3 text-left text-[12px] text-dim"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ozone">
              // Sandbox preview: mocked, not live
            </p>
            <p data-testid="synthetic-note">
              Synthetic demo data only. AI, saving and moderation are simulated. Nothing is
              uploaded, sent or stored on a server, and entries are lost on reload.
            </p>
            <button
              onClick={() => setCaptureOpen(true)}
              data-testid="list-add"
              className="flex min-h-[44px] items-center gap-1.5 border border-ozone bg-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-void transition-colors hover:border-flare hover:bg-flare"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" /> {copy.addLabel}
            </button>
            <p>
              Entries here exist only in this browser tab and are cleared on reload. Nothing is
              uploaded or sent.
            </p>
            <p role="note" data-testid={`${domain}-list-notice`}>
              {copy.notice}
            </p>
            {domain === 'wildlife' && <p>Wildlife positions are not shown on the public map.</p>}
            {loadError && (
              <p role="alert" className="text-flare">
                {loadError}
              </p>
            )}
            {ctx && data.mine.some((r) => r.status === 'pending') && (
              <button
                onClick={approveFirstPending}
                data-testid="sandbox-approve"
                className="min-h-[44px] border border-slate2 px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-silver hover:border-ozone hover:text-ozone"
              >
                Sandbox: approve my oldest pending entry (mock moderator)
              </button>
            )}
            {!items.length && (
              <p data-testid="empty-state">
                {showingMine ? 'You have no submissions yet.' : 'No approved entries yet.'}
              </p>
            )}
          </div>
        }
      />
      <ObservationCapture
        domain={domain}
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onSaved={() => {
          setFilter('mine');
          refresh();
        }}
      />
    </>
  );
}
