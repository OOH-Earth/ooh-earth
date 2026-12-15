import { useState, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import Nav from '@/components/ooh/Nav';
import MediaCorpsMap from '@/components/ooh/report/MediaCorpsMap';
import MediaCorpGlobe from '@/components/ooh/report/MediaCorpGlobe';
import MediaCorpDetail from '@/components/ooh/report/MediaCorpDetail';
import MapStyleSwitcher from '@/components/ooh/map/MapStyleSwitcher';
import { base44 } from '@/api/base44Client';
import {
  Search,
  Megaphone,
  Globe2,
  Loader2,
  Database,
  Map as MapIcon,
  List,
  Building2,
  Radar,
  Maximize2,
  Globe,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const SCOPE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'global', label: 'Global' },
  { value: 'regional', label: 'Regional' },
  { value: 'local', label: 'Local' },
];

const VIEW_MODES = [
  { value: 'map', label: 'Map', icon: MapIcon },
  { value: 'globe', label: '3D Globe', icon: Globe2 },
  { value: 'list', label: 'List', icon: List },
];

const isGlobalSouth = (c) => isFinite(c.lat) && c.lat < 35;

export default function MediaCorps() {
  const [scopeFilter, setScopeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [viewMode, setViewMode] = useState('map');
  const [searchAsMove, setSearchAsMove] = useState(false);
  const [mapBounds, setMapBounds] = useState(null);
  const [showCoverage, setShowCoverage] = useState(false);
  const [globalSouthOnly, setGlobalSouthOnly] = useState(false);
  const [fitAllNonce, setFitAllNonce] = useState(0);

  // null while loading, [] once loaded. A failed load is tracked separately (corpsError) so it is
  // never presented as "the registry is empty".
  const {
    data: corpsData,
    isLoading: corpsLoading,
    isError: corpsError,
    refetch: refetchCorps,
  } = useQuery({
    queryKey: ['media-corps'],
    queryFn: () => base44.entities.MediaCorp.list('name'),
  });
  const corps = corpsLoading ? null : corpsData || [];

  const handleBoundsChange = useCallback((b) => setMapBounds(b), []);
  const clearFilters = useCallback(() => {
    setScopeFilter('all');
    setSearch('');
    setGlobalSouthOnly(false);
  }, []);

  const filtered = useMemo(
    () =>
      (corps || []).filter((c) => {
        const scopeMatch = scopeFilter === 'all' || c.scope === scopeFilter;
        const q = search.trim().toLowerCase();
        const searchMatch =
          !q ||
          `${c.name} ${c.hq} ${c.parent || ''} ${(c.regions || []).join(' ')}`
            .toLowerCase()
            .includes(q);
        const gsMatch = !globalSouthOnly || isGlobalSouth(c);
        return scopeMatch && searchMatch && gsMatch;
      }),
    [corps, scopeFilter, search, globalSouthOnly],
  );

  const visibleCorps = useMemo(() => {
    if (!searchAsMove || !mapBounds) return filtered;
    return filtered.filter(
      (c) =>
        isFinite(c.lat) &&
        isFinite(c.lng) &&
        c.lat >= mapBounds.south &&
        c.lat <= mapBounds.north &&
        c.lng >= mapBounds.west &&
        c.lng <= mapBounds.east,
    );
  }, [filtered, searchAsMove, mapBounds]);

  const sidebarCorps = searchAsMove ? visibleCorps : filtered;

  const stats = useMemo(() => {
    const all = corps || [];
    return {
      total: all.length,
      global: all.filter((c) => c.scope === 'global').length,
      globalSouth: all.filter(isGlobalSouth).length,
      countries: all.reduce((sum, c) => sum + (c.countries || 0), 0),
      panels: all.reduce((sum, c) => sum + (c.panels || 0), 0),
      regions: {
        'Asia-Pacific': all.filter((c) => (c.regions || []).includes('Asia-Pacific')).length,
        Europe: all.filter((c) => (c.regions || []).includes('Europe')).length,
        'North America': all.filter((c) => (c.regions || []).includes('North America')).length,
        'Latin America': all.filter((c) => (c.regions || []).includes('Latin America')).length,
        Africa: all.filter((c) => (c.regions || []).includes('Africa')).length,
        'Middle East': all.filter((c) => (c.regions || []).includes('Middle East')).length,
      },
    };
  }, [corps]);

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden [@media(max-height:500px)]:static [@media(max-height:500px)]:inset-auto [@media(max-height:500px)]:min-h-screen [@media(max-height:500px)]:overflow-visible bg-void pt-[calc(7rem_+_env(safe-area-inset-top))] md:pt-[calc(8rem_+_env(safe-area-inset-top))] pb-[calc(76px_+_env(safe-area-inset-bottom))] lg:pb-0">
      <Nav />

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate2/60 bg-void/90 px-3 py-2 backdrop-blur-md md:px-5">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-ozone" />
          <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-ozone">
            // Media Corps Registry
          </span>
          <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-dim lg:inline">
            {corps === null
              ? '· loading registry'
              : corpsError
                ? '· registry could not be loaded'
                : stats.total === 0
                  ? '· no companies published yet'
                  : `· ${stats.total} corps · ${stats.countries}+ countries · ${(stats.panels / 1000000).toFixed(1)}M+ panels`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <MapStyleSwitcher />
          <span className="hidden items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.15em] text-dim sm:flex">
            <Database className="h-2.5 w-2.5" /> DB
          </span>
        </div>
      </div>

      {/* Scope filter + view toggle + search */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate2/60 bg-void px-3 py-2 md:px-5">
        {SCOPE_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setScopeFilter(f.value)}
            className={`px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.15em] border transition-colors ${scopeFilter === f.value ? 'border-ozone bg-ozone/10 text-ozone' : 'border-slate2 text-darkgray hover:border-ozone/50'}`}
          >
            {f.label}
          </button>
        ))}

        {/* Global South filter */}
        <button
          onClick={() => setGlobalSouthOnly((v) => !v)}
          title="Filter to Global South HQs (below 35°N)"
          className={`flex items-center gap-1 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.15em] border transition-colors ${globalSouthOnly ? 'border-flare bg-flare/10 text-flare' : 'border-slate2 text-darkgray hover:border-flare/50'}`}
        >
          <Globe className="h-3 w-3" /> S.{stats.globalSouth}
        </button>

        {/* View mode toggle */}
        <div className="flex items-center border border-slate2 ml-1">
          {VIEW_MODES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.value}
                onClick={() => setViewMode(m.value)}
                title={m.label}
                className={`flex items-center gap-1 px-2 py-1 transition-colors ${viewMode === m.value ? 'bg-ozone text-void' : 'text-darkgray hover:text-ozone'}`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden font-mono text-[9px] font-bold uppercase tracking-[0.15em] sm:inline">
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Coverage toggle */}
        {viewMode !== 'list' && (
          <button
            onClick={() => setShowCoverage((v) => !v)}
            title="Toggle coverage areas"
            className={`flex items-center gap-1 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.15em] border transition-colors ${showCoverage ? 'border-ozone bg-ozone/10 text-ozone' : 'border-slate2 text-darkgray hover:border-ozone/50'}`}
          >
            <Radar className="h-3 w-3" /> Coverage
          </button>
        )}

        {/* Search as I move */}
        {viewMode !== 'list' && (
          <label className="hidden items-center gap-1.5 cursor-pointer select-none md:flex">
            <input
              type="checkbox"
              checked={searchAsMove}
              onChange={(e) => setSearchAsMove(e.target.checked)}
              className="h-3 w-3 accent-[#EDFF00]"
            />
            <span className="font-mono text-[8px] uppercase tracking-[0.15em] text-darkgray">
              Search as I move
            </span>
          </label>
        )}

        <div className="relative ml-auto">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-dim" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search corps…"
            className="w-full bg-void border border-slate2 pl-7 pr-2 py-1 font-display text-xs text-silver outline-none transition-colors placeholder:text-dim focus:border-ozone sm:w-56"
          />
        </div>
      </div>

      {/* Regional breakdown bar */}
      <div className="hidden items-center gap-3 border-b border-slate2/60 bg-void px-5 py-1.5 md:flex [@media(max-height:500px)]:md:hidden">
        <span className="font-mono text-[8px] uppercase tracking-[0.25em] text-dim/60">
          Regions:
        </span>
        {Object.entries(stats.regions)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => (
            <span
              key={k}
              className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-darkgray"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-slate2" /> {k.replace(/ /g, '\u00A0')}{' '}
              <span className="text-ozone">{v}</span>
            </span>
          ))}
      </div>

      {/* Main split */}
      <div className="flex min-h-0 flex-1 [@media(max-height:500px)]:h-[300px] [@media(max-height:500px)]:flex-none">
        {/* Sidebar */}
        <aside
          className={`${viewMode === 'list' ? 'flex w-full' : 'hidden w-[280px] shrink-0 lg:flex'} flex-col border-r border-slate2/60 bg-card`}
        >
          <div className="border-b border-slate2/60 px-4 py-2.5 flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-[0.25em] text-dim">
              {corpsError
                ? '// registry unavailable'
                : corps !== null && corps.length === 0
                  ? '// no companies yet'
                  : `// ${sidebarCorps.length} corps${searchAsMove && mapBounds ? ' in view' : ''}`}
            </span>
            {searchAsMove && viewMode !== 'list' && (
              <span className="font-mono text-[7px] uppercase tracking-[0.15em] text-ozone/60">
                live
              </span>
            )}
          </div>
          <div
            className={`min-h-0 flex-1 overflow-y-auto divide-y divide-slate2/30 ${viewMode === 'list' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate2/30 p-px' : ''}`}
          >
            {corps === null ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-4 w-4 animate-spin text-ozone" />
              </div>
            ) : (
              sidebarCorps.map((corp) => (
                <button
                  key={corp.id}
                  onClick={() => {
                    setSelected(corp);
                    if (viewMode === 'list') setViewMode('map');
                  }}
                  className={`group flex w-full ${viewMode === 'list' ? 'flex-col gap-2 p-4 bg-card' : 'items-center gap-2.5 px-4 py-2.5 text-left'} text-left transition-colors hover:bg-ozone/5 ${selected?.id === corp.id ? 'bg-ozone/5' : ''}`}
                >
                  {viewMode === 'list' ? (
                    <>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            background:
                              corp.scope === 'global'
                                ? '#EDFF00'
                                : corp.scope === 'regional'
                                  ? '#FF5C00'
                                  : '#B2B2B2',
                          }}
                        />
                        <span className="font-display text-sm font-bold text-silver truncate">
                          {corp.name}
                        </span>
                        {isGlobalSouth(corp) && (
                          <span className="font-mono text-[6px] uppercase tracking-[0.1em] text-flare/70 border border-flare/30 px-1">
                            GS
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[8px] uppercase tracking-[0.1em] text-dim">
                        {corp.hq}
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[8px] text-darkgray">
                        {corp.countries > 0 && <span>{corp.countries} countries</span>}
                        {corp.panels > 0 && (
                          <span>
                            {corp.panels >= 1000000
                              ? (corp.panels / 1000000).toFixed(1) + 'M'
                              : Math.round(corp.panels / 1000) + 'K'}{' '}
                            panels
                          </span>
                        )}
                      </div>
                      {corp.parent && (
                        <div className="font-mono text-[7px] text-dim/60 truncate">
                          {corp.parent}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          background:
                            corp.scope === 'global'
                              ? '#EDFF00'
                              : corp.scope === 'regional'
                                ? '#FF5C00'
                                : '#B2B2B2',
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-[13px] font-bold text-silver">
                            {corp.name}
                          </span>
                          {isGlobalSouth(corp) && (
                            <span className="font-mono text-[6px] uppercase tracking-[0.1em] text-flare/70 border border-flare/30 px-0.5">
                              GS
                            </span>
                          )}
                        </div>
                        <div className="truncate font-mono text-[8px] uppercase tracking-[0.1em] text-dim">
                          {corp.hq}
                        </div>
                      </div>
                      {corp.panels > 0 && (
                        <span className="shrink-0 font-mono text-[8px] text-dim">
                          {corp.panels >= 1000000
                            ? (corp.panels / 1000000).toFixed(1) + 'M'
                            : Math.round(corp.panels / 1000) + 'K'}
                        </span>
                      )}
                    </>
                  )}
                </button>
              ))
            )}
            {corps !== null && sidebarCorps.length === 0 && (
              <div
                role={corpsError || corps.length === 0 ? 'status' : undefined}
                className="px-4 py-8 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-dim"
              >
                {corpsError ? (
                  <>
                    <p>The registry could not be loaded. This does not mean it is empty.</p>
                    <button
                      type="button"
                      onClick={() => refetchCorps()}
                      className="mt-3 inline-flex min-h-11 items-center border border-ozone px-4 text-ozone hover:bg-ozone hover:text-void"
                    >
                      Try again
                    </button>
                  </>
                ) : corps.length === 0 ? (
                  'No companies published yet'
                ) : searchAsMove ? (
                  'No corps in view — pan the map'
                ) : (
                  'No match'
                )}
              </div>
            )}
          </div>
          {viewMode !== 'list' && (
            <div className="border-t border-slate2/60 p-3">
              <Link
                to="/report"
                className="flex items-center justify-center gap-1.5 border border-ozone bg-ozone px-3 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-void transition-colors hover:bg-flare hover:border-flare"
              >
                <Megaphone className="h-3 w-3" /> File a report
              </Link>
            </div>
          )}
        </aside>

        {/* Map / Globe view */}
        {viewMode !== 'list' && (
          <div className="relative min-h-0 flex-1">
            {corps === null ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-ozone" />
              </div>
            ) : (
              <>
                {viewMode === 'globe' ? (
                  <MediaCorpGlobe
                    corps={filtered}
                    selected={selected}
                    onSelect={(id) => setSelected(corps.find((c) => c.id === id))}
                    onBoundsChange={handleBoundsChange}
                    showCoverage={showCoverage}
                    fitAllNonce={fitAllNonce}
                  />
                ) : (
                  <MediaCorpsMap
                    corps={filtered}
                    selected={selected}
                    onSelect={setSelected}
                    onBoundsChange={handleBoundsChange}
                    showCoverage={showCoverage}
                    fitAllNonce={fitAllNonce}
                  />
                )}

                {/* Empty states: the sidebar message is hidden below lg, so say it on the map too */}
                {filtered.length === 0 && (
                  <div
                    role="status"
                    className="pointer-events-none absolute inset-0 z-[900] flex items-center justify-center p-6 text-center"
                  >
                    <div className="pointer-events-auto max-w-xs border border-slate2 bg-void/90 p-5 backdrop-blur-md">
                      <p className="font-display text-sm font-bold text-silver">
                        {corpsError
                          ? 'The registry could not be loaded'
                          : corps.length === 0
                            ? 'No media corps published yet'
                            : 'No corps match these filters'}
                      </p>
                      <p className="mt-1 text-xs text-darkgray">
                        {corpsError
                          ? 'Something went wrong reaching it. This does not mean the registry is empty. Please try again.'
                          : corps.length === 0
                            ? 'No companies have been published yet, and we have not claimed any coverage. If you know an outdoor media owner, add what you saw to a report or get in touch.'
                            : 'Try a different search or clear the filters.'}
                      </p>
                      {corpsError ? (
                        <button
                          type="button"
                          onClick={() => refetchCorps()}
                          className="mt-3 inline-flex min-h-11 items-center border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone hover:bg-ozone hover:text-void"
                        >
                          Try again
                        </button>
                      ) : corps.length === 0 ? (
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                          <Link
                            to="/report"
                            className="inline-flex min-h-11 items-center border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone hover:bg-ozone hover:text-void"
                          >
                            File a report
                          </Link>
                          <Link
                            to="/contact"
                            className="inline-flex min-h-11 items-center border border-slate2 px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-silver hover:border-ozone hover:text-ozone"
                          >
                            Contact us
                          </Link>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-3 inline-flex min-h-11 items-center border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone hover:bg-ozone hover:text-void"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Mobile list toggle */}
                <div className="absolute bottom-3 left-3 right-3 z-[1000] lg:hidden">
                  <div className="flex gap-1 overflow-x-auto border border-slate2 bg-void/90 p-1.5 backdrop-blur-md">
                    {(searchAsMove ? visibleCorps : filtered).slice(0, 8).map((corp) => (
                      <button
                        key={corp.id}
                        onClick={() => setSelected(corp)}
                        className={`shrink-0 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.1em] border transition-colors ${selected?.id === corp.id ? 'border-ozone bg-ozone/10 text-ozone' : 'border-slate2 text-darkgray'}`}
                      >
                        {corp.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fit all button: below the Leaflet zoom control, and only when there are pins */}
                {filtered.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFitAllNonce((n) => n + 1)}
                    title="Fit all corps"
                    aria-label="Fit all corps"
                    className="absolute left-2.5 top-[5.75rem] z-[1000] flex h-9 w-9 items-center justify-center border border-slate2 bg-void/80 font-mono text-darkgray backdrop-blur-md transition-colors hover:border-ozone hover:text-ozone"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                )}

                {/* Legend */}
                <div className="absolute right-3 top-3 z-[1000] hidden flex-col gap-1.5 border border-slate2 bg-void/90 p-2.5 backdrop-blur-md sm:flex">
                  <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-dim">
                    Scope
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-darkgray">
                    <span className="h-2 w-2 rounded-full bg-ozone" /> Global
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-darkgray">
                    <span className="h-2 w-2 rounded-full bg-flare" /> Regional
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-darkgray">
                    <span className="h-2 w-2 rounded-full bg-darkgray" /> Local
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.15em] text-dim/60">
                    <Building2 className="h-2.5 w-2.5" /> Pin size = panels
                  </span>
                  {showCoverage && (
                    <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.15em] text-ozone/60">
                      <Radar className="h-2.5 w-2.5" /> Circle = reach
                    </span>
                  )}
                </div>

                {/* Detail drawer */}
                <MediaCorpDetail corp={selected} onClose={() => setSelected(null)} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
