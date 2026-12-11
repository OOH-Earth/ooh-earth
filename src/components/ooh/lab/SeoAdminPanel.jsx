import { useEffect, useState, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { META, getRouteMeta } from '@/lib/routeMeta';
import { useToast } from '@/components/ui/use-toast';
import {
  Loader2,
  ImageIcon,
  Sparkles,
  Search,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';

// Routes the admin can manage. Static routes from META, plus dynamic prefixes
// that represent a class of pages (store item, blog post, location, etc.).
// `path` is a route TEMPLATE, never a real navigable URL (the literal ":id"
// is not a record) -- never render it as a clickable link, and never send
// it anywhere that expects a real destination.
const DYNAMIC_ROUTES = [
  { path: '/store/:id', label: 'Store item (detail)', base: '/store' },
  { path: '/blog/:slug', label: 'Blog article (detail)', base: '/blog' },
  { path: '/location/:id', label: 'Location (detail)', base: '/map' },
  { path: '/bus-stop/:id', label: 'Bus stop (detail)', base: '/bus-stops' },
  { path: '/careers/:id', label: 'Career role (detail)', base: '/careers' },
  { path: '/access-keys/:slug', label: 'Access key (detail)', base: '/access-keys' },
  { path: '/category/:slug', label: 'Category directory', base: '/categories' },
  { path: '/capital/:slug', label: 'Capital lead (detail)', base: '/campaign' },
];

// Generic fallback description for a dynamic route family with no saved
// PageMeta record yet -- individual records (e.g. a real Location) get
// their own real title/description at render time (see src/lib/seoContext.jsx
// + each detail page's own useSeo() override); this is only the admin's
// starting draft for the template-level fallback card.
const DYNAMIC_DESC_FALLBACK =
  'Real-time OOH Earth record, tagged and verified by the field network.';

function allRoutes() {
  const statics = Object.keys(META).map((p) => ({
    path: p,
    label: META[p].title.split(' — ')[0],
    dynamic: false,
  }));
  const dyn = DYNAMIC_ROUTES.map((r) => ({ path: r.path, label: r.label, dynamic: true }));
  return [...statics, ...dyn];
}

export default function SeoAdminPanel() {
  const { toast } = useToast();
  const [records, setRecords] = useState(null); // PageMeta records keyed by path
  const [query, setQuery] = useState('');
  const [savingPath, setSavingPath] = useState(null);
  const [genPath, setGenPath] = useState(null);
  const [bulkGen, setBulkGen] = useState({ active: false, done: 0, total: 0, current: '' });
  const [savingAll, setSavingAll] = useState({ active: false, done: 0, total: 0 });
  // Local edit drafts: path -> { title, description, noindex }
  const [drafts, setDrafts] = useState({});

  const routes = allRoutes();

  const load = useCallback(async () => {
    try {
      const recs = await base44.entities.PageMeta.list('-updated_date', 300);
      // Dedup by path — keep the most complete record (og_generated > og_image > newest),
      // delete the rest. Prevents "stuck on old image" when a save shadows a generated card.
      const byPath = {};
      for (const r of recs) {
        if (r.path) (byPath[r.path] = byPath[r.path] || []).push(r);
      }
      const map = {};
      for (const path of Object.keys(byPath)) {
        const arr = byPath[path];
        if (arr.length > 1) {
          arr.sort(
            (a, b) =>
              (b.og_generated ? 1 : 0) - (a.og_generated ? 1 : 0) ||
              (b.og_image ? 1 : 0) - (a.og_image ? 1 : 0) ||
              new Date(b.updated_date).getTime() - new Date(a.updated_date).getTime(),
          );
          arr.slice(1).forEach((r) => base44.entities.PageMeta.delete(r.id).catch(() => {}));
        }
        map[path] = arr[0];
      }
      setRecords(map);
      // Seed drafts from existing records / static fallback. Dynamic routes
      // have no entry in META (it only holds literal static paths) -- fall
      // back to the route's own label/generic copy so "Generate card" isn't
      // blocked behind an empty title for every dynamic route by default.
      const d = {};
      for (const route of allRoutes()) {
        const rec = map[route.path];
        const fb = META[route.path];
        d[route.path] = {
          title: rec?.title || fb?.title || (route.dynamic ? `${route.label} — OOH Earth` : ''),
          description: rec?.description || fb?.desc || (route.dynamic ? DYNAMIC_DESC_FALLBACK : ''),
          noindex: rec?.noindex || false,
        };
      }
      setDrafts(d);
    } catch {
      setRecords({});
      setDrafts({});
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const draft = (path) => drafts[path] || { title: '', description: '', noindex: false };
  const setDraft = (path, patch) =>
    setDrafts((p) => ({ ...p, [path]: { ...draft(path), ...patch } }));

  const save = async (path) => {
    const d = draft(path);
    setSavingPath(path);
    try {
      const existing = records?.[path];
      if (existing?.id) {
        await base44.entities.PageMeta.update(existing.id, {
          title: d.title,
          description: d.description,
          noindex: d.noindex,
        });
      } else {
        const created = await base44.entities.PageMeta.create({
          path,
          title: d.title,
          description: d.description,
          noindex: d.noindex,
        });
        setRecords((p) => ({ ...p, [path]: created }));
      }
      setRecords((p) => ({ ...p, [path]: { ...p[path], ...d } }));
      toast({ title: `SEO saved · ${path}` });
    } catch {
      toast({ title: 'Save failed', variant: 'destructive' });
    } finally {
      setSavingPath(null);
    }
  };

  // A route is "dirty" if its draft differs from the saved record (or has content with no record).
  const isDirty = (path) => {
    const d = draft(path);
    const rec = records?.[path];
    if (!rec) return !!(d.title || d.description || d.noindex);
    return (
      d.title !== (rec.title || '') ||
      d.description !== (rec.description || '') ||
      !!d.noindex !== !!rec.noindex
    );
  };

  const dirtyCount = routes.filter((r) => isDirty(r.path)).length;

  // Save every dirty draft in one pass — creates or updates per route, then resyncs
  // from the server so ids / og_image stay authoritative.
  const saveAll = async () => {
    const targets = routes.filter((r) => isDirty(r.path));
    if (!targets.length) {
      toast({ title: 'No unsaved changes' });
      return;
    }
    setSavingAll({ active: true, done: 0, total: targets.length });
    let ok = 0;
    for (const r of targets) {
      const d = draft(r.path);
      const existing = records?.[r.path];
      try {
        if (existing?.id) {
          await base44.entities.PageMeta.update(existing.id, {
            title: d.title,
            description: d.description,
            noindex: d.noindex,
          });
        } else {
          const created = await base44.entities.PageMeta.create({
            path: r.path,
            title: d.title,
            description: d.description,
            noindex: d.noindex,
          });
          setRecords((p) => ({ ...p, [r.path]: created }));
        }
        ok++;
      } catch {
        /* skip individual failures */
      }
      setSavingAll((s) => ({ ...s, done: ok }));
    }
    setSavingAll({ active: false, done: ok, total: targets.length });
    await load();
    toast({ title: `Saved ${ok}/${targets.length} routes` });
  };

  const generateOg = async (path) => {
    const d = draft(path);
    if (!d.title) {
      toast({ title: 'Add a title first', variant: 'destructive' });
      return;
    }
    setGenPath(path);
    try {
      const res = await base44.functions.invoke('generateOgImage', {
        path,
        title: d.title,
        subtitle: d.description,
      });
      const data = res?.data ?? res;
      if (data?.url) {
        // Merge the server-persisted record (carries id) so a later Save updates
        // instead of creating a duplicate that would shadow the generated card.
        setRecords((p) => ({
          ...p,
          [path]: {
            ...(p[path] || {}),
            ...(data.saved || {}),
            path,
            og_image: data.url,
            og_generated: true,
          },
        }));
        toast({ title: 'Social card generated' });
      } else {
        toast({ title: data?.error || 'Generation failed', variant: 'destructive' });
      }
    } catch (e) {
      toast({ title: e?.message || 'Generation failed', variant: 'destructive' });
    } finally {
      setGenPath(null);
    }
  };

  // Bulk-generate branded social cards for every route that doesn't have one yet.
  // Runs sequentially (each image takes 5-10s) and updates progress live.
  const generateAllMissing = async () => {
    const targets = routes.filter((r) => {
      const rec = records?.[r.path];
      return !rec?.og_generated && !r.dynamic;
    });
    if (!targets.length) {
      toast({ title: 'All routes already have social cards' });
      return;
    }
    setBulkGen({ active: true, done: 0, total: targets.length, current: targets[0].path });
    let done = 0;
    for (const r of targets) {
      const d = draft(r.path);
      setBulkGen({ active: true, done, total: targets.length, current: r.path });
      try {
        const res = await base44.functions.invoke('generateOgImage', {
          path: r.path,
          title: d.title,
          subtitle: d.description,
        });
        const data = res?.data ?? res;
        if (data?.url) {
          setRecords((p) => ({
            ...p,
            [r.path]: {
              ...(p[r.path] || {}),
              ...(data.saved || {}),
              path: r.path,
              og_image: data.url,
              og_generated: true,
            },
          }));
        }
      } catch {
        /* skip individual failures, continue */
      }
      done++;
      setBulkGen({ active: true, done, total: targets.length, current: r.path });
    }
    setBulkGen({ active: false, done, total: targets.length, current: '' });
    toast({ title: `Generated ${done} social cards` });
  };

  const filtered = routes.filter((r) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return r.path.toLowerCase().includes(q) || r.label.toLowerCase().includes(q);
  });

  // The image the app actually applies for a route: only a route's own static
  // image (routeMeta). Stored PageMeta.og_image values are NOT applied anywhere
  // (see resolveMeta in seoContext.jsx), and Home, About and Location pages
  // intentionally have no preview image at all.
  const ogFor = (path) => getRouteMeta(path).image || null;

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-slate2 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-silver/55">
        <Sparkles className="h-3.5 w-3.5 text-ozone" /> SEO · Social Cards · Metadata
      </div>

      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="flex items-center gap-2 border border-slate2 px-2.5 py-1.5">
          <Search className="h-3 w-3 text-silver/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter routes…"
            className="w-44 bg-transparent font-mono text-[10px] uppercase tracking-[0.15em] text-silver placeholder:text-silver/30 focus:outline-none"
          />
        </div>
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-silver/40">
          {records
            ? `${Object.keys(records).length} customized · ${routes.length} total routes`
            : 'loading…'}
        </span>
        <button
          onClick={saveAll}
          disabled={savingAll.active || !records}
          className="ml-auto flex items-center gap-1.5 border border-silver/60 bg-silver/5 px-3 py-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.15em] text-silver transition-colors hover:bg-silver hover:text-void disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-ozone/10 disabled:hover:text-ozone"
        >
          {savingAll.active ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <CheckCircle2 className="h-3 w-3" />
          )}
          {savingAll.active
            ? `Saving ${savingAll.done}/${savingAll.total}…`
            : `Save all${dirtyCount ? ` (${dirtyCount})` : ''}`}
        </button>
        <button
          onClick={generateAllMissing}
          disabled
          title="Disabled: generated cards are not applied to any page"
          aria-disabled="true"
          className="flex items-center gap-1.5 border border-ozone bg-ozone/10 px-3 py-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.15em] text-ozone transition-colors hover:bg-ozone hover:text-void disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-ozone/10 disabled:hover:text-ozone"
        >
          {bulkGen.active ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          Generate all missing
        </button>
      </div>
      {bulkGen.active && (
        <div className="px-4 pb-2 font-mono text-[9px] uppercase tracking-[0.15em] text-flare">
          → {bulkGen.current} ({bulkGen.done}/{bulkGen.total})
        </div>
      )}

      <p className="px-4 pb-3 font-mono text-[10px] leading-relaxed text-silver/45">
        Edit per-route titles, descriptions, and noindex — these are applied. Custom preview images
        are switched off site-wide: generated cards are not applied to any page (they were 1024×1024
        JPEG data served as .png, not the declared 1200×630). Each row's preview shows the image the
        site actually applies; Home, About and Location pages intentionally have none. Previously
        stored cards are kept as-is and can be re-enabled later.
      </p>

      <div className="divide-y divide-slate2/40">
        {filtered.map((route) => {
          const d = draft(route.path);
          const rec = records?.[route.path];
          const og = ogFor(route.path);
          const customized = !!rec;
          return (
            <div key={route.path} className="px-4 py-3.5">
              <div className="flex items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${isDirty(route.path) ? 'bg-flare animate-pulse' : customized ? 'bg-ozone' : 'bg-slate2'}`}
                  title={
                    isDirty(route.path) ? 'Unsaved changes' : customized ? 'Customized' : 'Default'
                  }
                />
                <span className="font-display text-sm font-bold text-silver">{route.label}</span>
                {route.dynamic && (
                  <span className="border border-flare/40 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.15em] text-flare">
                    dynamic
                  </span>
                )}
                {customized && (
                  <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-ozone">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    custom
                  </span>
                )}
                {!route.dynamic && (
                  <a
                    href={route.path}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto text-silver/30 transition-colors hover:text-ozone"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <span
                  className={`font-mono text-[9px] tracking-[0.1em] text-silver/35 ${route.dynamic ? 'ml-auto' : ''}`}
                >
                  {route.path}
                </span>
              </div>

              <div className="mt-2.5 flex flex-col gap-3 md:flex-row">
                {/* OG preview */}
                <div className="shrink-0">
                  <div className="relative h-[78px] w-[148px] overflow-hidden border border-slate2/50 bg-void">
                    {og ? (
                      <img src={og} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ImageIcon className="h-5 w-5 text-slate2" />
                        <span className="sr-only">No preview image is applied to this page</span>
                      </div>
                    )}
                  </div>
                  <p className="mt-1 w-[148px] font-mono text-[8px] uppercase leading-snug tracking-[0.1em] text-silver/40">
                    {og ? 'Applied image' : 'No preview image'}
                    {rec?.og_image ? ' · stored card not applied' : ''}
                  </p>
                  <button
                    onClick={() => generateOg(route.path)}
                    disabled
                    aria-disabled="true"
                    title="Disabled: generated cards are not applied to any page"
                    className="mt-1.5 flex w-[148px] items-center justify-center gap-1.5 border border-ozone/50 bg-ozone/10 px-2 py-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.15em] text-ozone transition-colors hover:bg-ozone hover:text-void disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-ozone/10 disabled:hover:text-ozone"
                  >
                    {genPath === route.path ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    {rec?.og_generated ? 'Regenerate' : 'Generate card'}
                  </button>
                </div>

                {/* Editors */}
                <div className="flex-1 space-y-2">
                  <div>
                    <label className="font-mono text-[8px] uppercase tracking-[0.2em] text-silver/45">
                      Title
                    </label>
                    <input
                      value={d.title}
                      onChange={(e) => setDraft(route.path, { title: e.target.value })}
                      className="mt-0.5 w-full border border-slate2/50 bg-void px-2 py-1.5 font-display text-[12px] text-silver focus:border-ozone focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[8px] uppercase tracking-[0.2em] text-silver/45">
                      Description
                    </label>
                    <textarea
                      value={d.description}
                      onChange={(e) => setDraft(route.path, { description: e.target.value })}
                      rows={2}
                      className="mt-0.5 w-full resize-none border border-slate2/50 bg-void px-2 py-1.5 font-display text-[11px] leading-relaxed text-silver focus:border-ozone focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setDraft(route.path, { noindex: !d.noindex })}
                      className={`flex items-center gap-1.5 border px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.15em] transition-colors ${d.noindex ? 'border-destructive bg-destructive/10 text-destructive' : 'border-slate2 text-silver/50 hover:border-silver/60'}`}
                    >
                      {d.noindex ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {d.noindex ? 'Noindex' : 'Indexable'}
                    </button>
                    <button
                      onClick={() => save(route.path)}
                      disabled={savingPath === route.path}
                      className="flex items-center gap-1.5 border border-ozone bg-ozone px-3 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.15em] text-void transition-colors hover:bg-flare hover:border-flare disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-ozone/10 disabled:hover:text-ozone"
                    >
                      {savingPath === route.path ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
