import { useState, useCallback, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ScanLine,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Tag,
  Building2,
  FileText,
  ArrowRight,
  RotateCcw,
  Upload,
  Navigation,
  Crosshair,
  Flag,
  X,
} from 'lucide-react';
import exifr from 'exifr';
import { compressImage } from '@/lib/imageCompress';
import { validateImageFile } from '@/lib/validateUpload';
import { useKeyboardFilePicker } from '@/hooks/useKeyboardFilePicker';
import Nav from '@/components/ooh/Nav';
import Breadcrumbs from '@/components/ooh/Breadcrumbs';
import SiteFooter from '@/components/ooh/SiteFooter';
import CameraViewfinder from '@/components/ooh/CameraViewfinder';
import PlaceSearch from '@/components/ooh/lab/PlaceSearch';
import { BrandIcon } from '@/components/ooh/BrandBadge';
import { metaFor } from '@/components/ooh/map/LocationThumb';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';

const SECTOR_LABELS = {
  fossil_fuel: 'Fossil Fuel',
  tobacco: 'Tobacco',
  alcohol: 'Alcohol',
  gambling: 'Gambling',
  ultra_processed_food: 'Ultra-Processed Food',
  surveillance: 'Surveillance',
  finance: 'Finance',
  real_estate: 'Real Estate',
  fashion: 'Fashion',
  automotive: 'Automotive',
  pharma: 'Pharma',
  other: 'Other',
};

const MAX_PHOTOS = 9;
// Views sent together for ONE analysis. Mirrors MAX_SCAN_IMAGES in
// base44/functions/scanAd/handler.ts; photos past this stay as extra gallery views.
const MAX_ANALYSED = 6;

const SURFACE_TYPES = [
  'billboard',
  'painted',
  'digital',
  'projection',
  'sticker',
  'mural',
  'transit',
  'other',
];

const REVIEW_TEXT_FIELDS = [
  { key: 'brand_name', label: 'Brand', icon: Tag },
  { key: 'campaign_name', label: 'Campaign', icon: FileText },
  { key: 'ad_agency', label: 'Agency', icon: Building2 },
  { key: 'parent_corp', label: 'Parent Corp', icon: Building2 },
  { key: 'ooh_operator', label: 'OOH Operator', icon: Building2 },
];

/**
 * Read-only strip of the photos in this scan. Rendered on every step so the
 * image never disappears once analysis starts. Each tile has its own loading
 * and error state; the cover (the first view sent to analysis) is labelled.
 */
function PhotoStrip({ photos, analysis = null }) {
  const [state, setState] = useState({}); // url -> 'ok' | 'error'
  if (!photos.length) return null;
  return (
    <div data-testid="photo-strip" className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {photos.map((url, i) => (
          <div
            key={`${url}-${i}`}
            data-testid="photo-strip-tile"
            className="relative h-20 w-20 overflow-hidden border border-slate2 bg-void"
          >
            {state[url] === 'error' ? (
              <span className="flex h-full w-full items-center justify-center p-1 text-center font-mono text-[8px] uppercase text-flare">
                Image failed to load
              </span>
            ) : (
              <img
                src={url}
                alt={i === 0 ? 'Cover photo' : `Photo ${i + 1}`}
                className="h-full w-full object-cover"
                onLoad={() => setState((p) => ({ ...p, [url]: 'ok' }))}
                onError={() => setState((p) => ({ ...p, [url]: 'error' }))}
              />
            )}
            {i === 0 && (
              <span className="absolute left-0 top-0 bg-ozone px-1 font-mono text-[7px] font-bold uppercase tracking-[0.1em] text-void">
                Cover
              </span>
            )}
          </div>
        ))}
      </div>
      <PhotoScopeNote count={photos.length} analysis={analysis} />
    </div>
  );
}

// Says what is (before a scan) or was (after) analysed. After a scan the wording
// comes from the response: a service that does not report images_submitted is
// treated as cover-only, so the page never claims more than happened.
function scopeNoteText(count, analysis) {
  if (analysis) {
    const { analysed, total } = analysis;
    const rest = total - analysed;
    if (total === 1) return 'This photo was analysed.';
    const extras =
      rest > 0
        ? ` ${rest === 1 ? 'The other photo is' : `The other ${rest} photos are`} saved as extra views (not analysed).`
        : '';
    if (analysed === 1) return `Only the cover photo was analysed.${extras}`;
    return `${analysed} photos were submitted together for one analysis as views of one location.${extras}`;
  }
  if (count <= 1) return 'This photo will be analysed.';
  if (count <= MAX_ANALYSED)
    return `${count} photos are sent with this scan, cover first. This note will say how many were actually analysed.`;
  return `The cover and the next ${MAX_ANALYSED - 1} photos (${MAX_ANALYSED} of ${count}) are sent with this scan. The other ${count - MAX_ANALYSED} are saved as extra views and not analysed. This note will say how many were actually analysed.`;
}

function PhotoScopeNote({ count, analysis = null }) {
  return (
    <p
      data-testid="photo-scope-note"
      className="font-mono text-[10px] leading-relaxed text-silver/50"
    >
      {scopeNoteText(count, analysis)}
    </p>
  );
}

function reviewFromDetection(det) {
  return {
    brand_name: det.brand_name && det.brand_name !== 'Unknown' ? det.brand_name : '',
    campaign_name: det.campaign_name || '',
    ad_agency: det.ad_agency || '',
    parent_corp: det.parent_corp || '',
    ooh_operator: det.ooh_operator || '',
    industry_sector: det.industry_sector || 'other',
    surface_type: SURFACE_TYPES.includes(det.surface_type) ? det.surface_type : 'other',
    harm_tags: det.harm_tags || [],
    notes: det.description || '',
  };
}

export default function AdScanLab() {
  const { toast } = useToast();
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const routeLocation = useLocation();
  const [photos, setPhotos] = useState([]); // uploaded file_urls; photos[0] is the cover/scan target
  const [uploading, setUploading] = useState(false);
  const uploadTrigger = useKeyboardFilePicker(uploading);
  const [scanning, setScanning] = useState(false);
  const [detection, setDetection] = useState(null);
  // {analysed, total}: what the last scan reported analysing, shown after the scan.
  const [analysis, setAnalysis] = useState(null);
  // Synchronous guard against a double activation sending two paid analyses.
  const scanningRef = useRef(false);
  const [review, setReview] = useState(null); // user-editable copy of AI fields; null while no ad detected
  const [cataloging, setCataloging] = useState(false);
  // The disabled={cataloging} attribute on the Catalog button only takes
  // effect after React commits a re-render -- two click events dispatched
  // in the same task (a fast real double-click/double-tap, or two
  // synthetic events in the same tick) both run catalogLocation() before
  // that commit happens, since `cataloging` state read at the top of the
  // second invocation is still whatever it was at last render. A ref
  // mutates synchronously and is visible to the second invocation
  // immediately, closing that window. See e2e/ad-scanner-resilience.spec.ts.
  const catalogingRef = useRef(false);
  const [cataloged, setCataloged] = useState(null);
  // Kept after a finished scan is cleared, so the catalogue result stays reachable.
  const [lastCataloged, setLastCataloged] = useState(null);
  const [photoCoords, setPhotoCoords] = useState(null);
  const [photoSource, setPhotoSource] = useState(null);
  // Synchronous mirror of photos.length: a multi-file selection runs several
  // handleCapture calls in one closure, so state read from render is stale.
  const photoCountRef = useRef(0);
  const gpsRef = useRef({}); // uploaded url -> {lat,lng} | null

  const handleCapture = useCallback(
    async (file) => {
      if (photoCountRef.current >= MAX_PHOTOS) {
        toast({ title: `Photo limit reached (${MAX_PHOTOS})`, variant: 'destructive' });
        return false;
      }
      const check = await validateImageFile(file);
      if (!check.ok) {
        toast({ title: `${file.name || 'Photo'}: ${check.error}`, variant: 'destructive' });
        return false;
      }
      setUploading(true);
      // GPS is read from every photo and remembered per uploaded URL; the pin
      // always follows the CURRENT cover (see the effect below).
      let gps = null;
      try {
        const g = await exifr.gps(file);
        if (g && isFinite(g.latitude) && isFinite(g.longitude)) {
          gps = { lat: g.latitude, lng: g.longitude };
        }
      } catch {
        /* no EXIF or not an image with GPS */
      }
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({
          file: await compressImage(file),
        });
        gpsRef.current[file_url] = gps;
        photoCountRef.current += 1;
        setPhotos((prev) => [...prev, file_url]);
        return true;
      } catch {
        toast({ title: `Upload failed: ${file.name || 'photo'}`, variant: 'destructive' });
        return false;
      } finally {
        setUploading(false);
      }
    },
    [toast],
  );

  const handleFileSelect = useCallback(
    async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      // Keep consuming files until the cap is reached, so a rejected or failed
      // file does not use up a slot; only files never attempted are "skipped".
      let tried = 0;
      for (const file of files) {
        if (photoCountRef.current >= MAX_PHOTOS) break;
        tried += 1;
        await handleCapture(file);
      }
      const skipped = files.length - tried;
      if (skipped > 0) {
        toast({
          title: `Only ${MAX_PHOTOS} photos per scan: ${skipped} file${skipped > 1 ? 's were' : ' was'} not added`,
          variant: 'destructive',
        });
      }
    },
    [handleCapture, toast],
  );

  useEffect(() => {
    if (photoSource === 'manual') return;
    const g = photos[0] ? gpsRef.current[photos[0]] : null;
    if (g) {
      setPhotoCoords(g);
      setPhotoSource('exif');
    } else if (photoSource === 'exif') {
      setPhotoCoords(null);
      setPhotoSource(null);
    }
  }, [photos, photoSource]);

  const removePhoto = (i) => {
    photoCountRef.current = Math.max(0, photoCountRef.current - 1);
    setPhotos((prev) => prev.filter((_, idx) => idx !== i));
  };
  const makeCover = (i) => setPhotos((prev) => [prev[i], ...prev.filter((_, idx) => idx !== i)]);

  const runScan = async () => {
    if (!photos.length || scanningRef.current) return;
    scanningRef.current = true;
    // Snapshot: everything below describes the photos actually sent.
    const snapshot = photos;
    setScanning(true);
    setDetection(null);
    setAnalysis(null);
    setReview(null);
    setCataloged(null);
    try {
      // One request, one report: the cover first, then the other views in order.
      // file_url stays the cover so a service that only knows the single-image
      // contract still analyses it.
      const sent = snapshot.slice(0, MAX_ANALYSED);
      const body =
        sent.length > 1 ? { file_url: snapshot[0], file_urls: sent } : { file_url: snapshot[0] };
      const resp = await base44.functions.invoke('scanAd', body);
      const reported = Number(resp.data?.images_submitted);
      const analysed =
        Number.isInteger(reported) && reported >= 1 && reported <= sent.length ? reported : 1;
      setAnalysis({ analysed, total: snapshot.length });
      const det = resp.data?.detection?.response || resp.data?.detection || resp.data;
      setDetection(det);
      // AI output is a starting draft, not a fact — seed the editable review
      // fields but require the user to hit "Catalog to atlas" themselves
      // before anything is written. Only ad-classified scans get a review
      // form; a "no ad detected" result has nothing worth editing.
      setReview(det?.is_advertising ? reviewFromDetection(det) : null);
    } catch {
      toast({ title: 'Scan failed', variant: 'destructive' });
    } finally {
      scanningRef.current = false;
      setScanning(false);
    }
  };

  const setReviewField = (key, value) => setReview((r) => ({ ...r, [key]: value }));

  const catalogLocation = async () => {
    if (!detection || !photos.length) return;
    if (catalogingRef.current) return;
    catalogingRef.current = true;
    setCataloging(true);
    try {
      const fields = review ?? reviewFromDetection(detection);
      const rec = await base44.entities.Location.create({
        title: fields.brand_name
          ? `Ad scan · ${fields.brand_name}`
          : `Ad scan · ${new Date().toLocaleDateString()}`,
        type: fields.surface_type || 'other',
        image_url: photos[0],
        lat: photoCoords?.lat,
        lng: photoCoords?.lng,
        brand_name: fields.brand_name || '',
        ad_agency: fields.ad_agency || '',
        parent_corp: fields.parent_corp || '',
        campaign_name: fields.campaign_name || '',
        ooh_operator: fields.ooh_operator || '',
        industry_sector: fields.industry_sector || 'other',
        harm_tags: fields.harm_tags || [],
        notes: fields.notes || '',
      });
      let photoFailures = 0;
      if (photos.length > 1) {
        const results = await Promise.allSettled(
          photos.slice(1).map((url, i) =>
            base44.entities.LocationPhoto.create({
              location_id: String(rec.id),
              url,
              display_order: i + 1,
              status: 'pending',
            }),
          ),
        );
        photoFailures = results.filter((r) => r.status === 'rejected').length;
      }
      setCataloged({ ...rec, photoFailures });
      // The Location record itself really was created — say so — but never
      // claim a clean "Cataloged to atlas" when some gallery photos silently
      // failed to attach; the failure has to reach the user, not just the
      // console (see e2e/ad-scanner.spec.ts for the regression this guards).
      toast(
        photoFailures > 0
          ? {
              title: `Cataloged, but ${photoFailures} photo${photoFailures > 1 ? 's' : ''} failed to attach`,
              variant: 'destructive',
            }
          : { title: 'Cataloged to atlas' },
      );
    } catch {
      toast({ title: 'Catalog failed', variant: 'destructive' });
    } finally {
      catalogingRef.current = false;
      setCataloging(false);
    }
  };

  const reset = () => {
    if (cataloged) setLastCataloged({ id: cataloged.id, title: cataloged.title });
    photoCountRef.current = 0;
    gpsRef.current = {};
    setPhotos([]);
    setDetection(null);
    setAnalysis(null);
    setReview(null);
    setCataloged(null);
    setPhotoCoords(null);
    setPhotoSource(null);
  };

  // The bottom-bar scanner button re-navigates to this same route. Give that
  // tap a visible result: a finished scan starts a new one, otherwise return to
  // the top without discarding work in progress.
  const tapKey = routeLocation.state?.scannerTap;
  const lastTapRef = useRef(tapKey);
  useEffect(() => {
    if (tapKey && tapKey !== lastTapRef.current) {
      lastTapRef.current = tapKey;
      if (cataloged) reset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [tapKey]);

  const confidencePct = detection ? Math.round((detection.confidence || 0) * 100) : 0;

  return (
    <div className="min-h-screen bg-void grid-bg text-silver">
      <Nav />
      <div className="mx-auto max-w-4xl page-top px-6 pb-12">
        <Breadcrumbs
          items={[{ label: 'Lab', to: '/lab' }, { label: 'Ad Scanner' }]}
          className="mb-4"
        />

        <header className="flex flex-wrap items-baseline gap-4 border-b border-slate2 pb-4">
          <h1 className="flex items-center gap-2 text-2xl font-bold uppercase tracking-[0.14em]">
            <ScanLine className="h-6 w-6 text-ozone" />
            Ad <span className="text-ozone">Scanner</span>
          </h1>
          <span className="ml-auto border border-flare/40 px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-flare">
            Test mode · prototype
          </span>
        </header>

        <p className="my-6 max-w-2xl font-mono text-xs leading-loose text-silver/50">
          Point-and-shoot advertising detection. The scanner identifies brands, agencies, and
          branding on any surface — billboards, transit, digital screens, stickers — and catalogs
          the hit into the OOH Earth atlas for the normal reporting flow.
        </p>

        {/* ── Step 1: Capture / upload (multi-photo) ──────────────────── */}
        {!detection && !scanning && (
          <div className="space-y-4">
            {lastCataloged && (
              <p
                data-testid="last-cataloged"
                className="border border-ozone/30 bg-ozone/5 px-3 py-2 font-mono text-[10px] leading-relaxed text-silver/70"
              >
                Previous scan cataloged{lastCataloged.title ? `: ${lastCataloged.title}` : ''}.{' '}
                <Link to={`/location/${lastCataloged.id}`} className="text-ozone underline">
                  Open record
                </Link>
              </p>
            )}
            <div className="flex items-center justify-between">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-silver/40">
                Step 01 — Capture or upload{' '}
                {photos.length > 0 && `(${photos.length}/${MAX_PHOTOS})`}
              </div>
              {photos.length > 0 && (
                <button
                  onClick={reset}
                  className="flex min-h-11 items-center gap-1.5 px-2 font-mono text-[9px] uppercase tracking-[0.2em] text-silver/40 transition-colors hover:text-ozone"
                >
                  <RotateCcw className="h-3 w-3" /> Clear all
                </button>
              )}
            </div>

            {photos.length < MAX_PHOTOS && (
              <>
                <CameraViewfinder onCapture={handleCapture} uploading={uploading} />
                <label
                  {...uploadTrigger.labelProps}
                  aria-label="Upload images"
                  className={`flex items-center justify-center gap-2 border border-slate2 py-3 font-mono text-[10px] uppercase tracking-[0.2em] text-silver/60 transition-colors ${uploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-ozone hover:text-ozone'}`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload images
                  <input
                    {...uploadTrigger.inputProps}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={uploading}
                    onChange={handleFileSelect}
                  />
                </label>
              </>
            )}

            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {photos.map((url, i) => (
                  <div key={`${url}-${i}`} className="flex w-24 flex-col gap-1">
                    <div className="relative h-24 w-24 overflow-hidden border border-slate2">
                      <img
                        src={url}
                        alt={i === 0 ? 'Cover photo' : `Photo ${i + 1}`}
                        className="h-full w-full object-cover"
                        onError={(ev) => {
                          ev.currentTarget.style.visibility = 'hidden';
                          ev.currentTarget.parentElement
                            ?.querySelector('[data-img-error]')
                            ?.classList.replace('hidden', 'flex');
                        }}
                      />
                      <span
                        data-img-error
                        className="absolute inset-0 hidden items-center justify-center p-1 text-center font-mono text-[8px] uppercase text-flare"
                      >
                        Image failed to load
                      </span>
                      {i === 0 && (
                        <span className="absolute left-0 top-0 bg-ozone px-1 font-mono text-[7px] font-bold uppercase tracking-[0.1em] text-void">
                          Cover
                        </span>
                      )}
                    </div>
                    {/* Controls sit below the image so each target is at least 44px. */}
                    <div className="flex items-stretch gap-1">
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => makeCover(i)}
                          aria-label={`Use photo ${i + 1} as cover`}
                          className="min-h-11 flex-1 border border-slate2 bg-void/80 px-1 font-mono text-[9px] uppercase tracking-[0.1em] text-silver hover:text-ozone"
                        >
                          Set cover
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        aria-label="Remove photo"
                        className="ml-auto flex min-h-11 min-w-11 items-center justify-center border border-slate2 bg-void/80 text-silver transition-colors hover:text-flare"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {photos.length > 0 && <PhotoScopeNote count={photos.length} />}

            {photos.length > 0 && (
              // This block only renders while !scanning (see the outer
              // guard above), so `scanning` is always false here -- no
              // loading label needed on the button itself; the dedicated
              // "Step 03 -- scanning" panel below covers that state.
              <button
                onClick={runScan}
                disabled={uploading}
                className="flex w-full items-center justify-center gap-2 border-2 border-ozone bg-ozone py-3 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-void transition-colors hover:bg-flare hover:border-flare disabled:opacity-40"
              >
                <ScanLine className="h-4 w-4" /> Run detection
              </button>
            )}
          </div>
        )}

        {/* ── Step 3: Results ──────────────────────────────────────────── */}
        {scanning && (
          <div className="mt-8 flex flex-col items-center gap-3 border border-slate2 bg-card py-12">
            <div className="relative">
              <ScanLine className="h-10 w-10 text-ozone animate-pulse" />
              <div className="absolute inset-0 animate-ping rounded-full border border-ozone/40" />
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-silver/50">
              Analyzing image…
            </span>
            <PhotoStrip photos={photos} />
            <span className="font-mono text-[9px] text-silver/40">
              {photos.length > 1
                ? `Sending ${Math.min(photos.length, MAX_ANALYSED)} photos with this scan, cover first${photos.length > MAX_ANALYSED ? `; the other ${photos.length - MAX_ANALYSED} stay as extra views` : ''}. The result reports how many were analysed.`
                : 'Sending this photo for analysis.'}
            </span>
          </div>
        )}

        {detection && !scanning && (
          <div className="mt-8 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-silver/40">
              Step 03 — Detection results
            </div>
            <PhotoStrip photos={photos} analysis={analysis} />

            {/* ── Detection dossier ── terminal window frame */}
            <div className="relative border border-slate2 bg-card crt-scanlines">
              {/* Terminal title bar — traffic lights + command path */}
              <div className="flex items-center gap-1.5 border-b border-slate2 bg-void/60 px-3 py-1.5">
                <span className="h-2 w-2 rounded-full bg-flare/70" />
                <span className="h-2 w-2 rounded-full bg-ozone/70" />
                <span className="h-2 w-2 rounded-full bg-dim/50" />
                <span className="ml-2 font-mono text-[9px] uppercase tracking-[0.2em] text-dim">
                  ROOT@OOH:~ - SCAN.SH
                </span>
                <span className="ml-auto font-mono text-[8px] uppercase tracking-[0.2em] text-ozone/60">
                  // dossier
                </span>
              </div>

              {/* Reticle corners */}
              <Crosshair className="pointer-events-none absolute left-2 top-8 h-3 w-3 text-ozone/50" />
              <Crosshair className="pointer-events-none absolute right-2 top-8 h-3 w-3 text-ozone/50" />
              <Crosshair className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 text-ozone/50" />
              <Crosshair className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 text-ozone/50" />

              {/* Location tags row — brought in from detail page for consistency */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-slate2/60 px-4 py-2 pl-9">
                {detection.surface_type &&
                  (() => {
                    const tm = metaFor(detection.surface_type);
                    return (
                      <span
                        className="flex items-center gap-1 border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.2em]"
                        style={{ color: tm.accent, borderColor: `${tm.accent}55` }}
                      >
                        <tm.Icon className="h-2.5 w-2.5" /> {tm.label}
                      </span>
                    );
                  })()}
                {detection.is_advertising ? (
                  <span className="border border-ozone/50 px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-ozone">
                    Ad detected
                  </span>
                ) : (
                  <span className="border border-flare/50 px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-flare">
                    No ad
                  </span>
                )}
                <span className="border border-flare/40 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.2em] text-flare">
                  pending
                </span>
                {detection.industry_sector && (
                  <span className="border border-slate2/50 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.2em] text-darkgray">
                    {SECTOR_LABELS[detection.industry_sector] || detection.industry_sector}
                  </span>
                )}
              </div>

              {/* Dossier header — brand logo + name + confidence */}
              <div className="flex items-center gap-3 border-b border-slate2 px-4 py-3 pl-9">
                {detection.is_advertising && detection.brand_name ? (
                  <BrandIcon name={detection.brand_name} size={36} />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate2/50">
                    {detection.is_advertising ? (
                      <CheckCircle2 className="h-5 w-5 text-ozone" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-flare" />
                    )}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-[15px] font-bold text-silver">
                    {detection.brand_name || 'Unknown surface'}
                  </div>
                  <span className="mt-0.5 inline-block font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                    {detection.is_advertising
                      ? '// advertising identified'
                      : '// no advertising detected'}
                  </span>
                </div>
                {/* Confidence readout */}
                <div className="flex flex-col items-end gap-1">
                  <span className="font-mono text-lg font-bold tabular text-ozone">
                    {confidencePct}%
                  </span>
                  <div className="h-1 w-16 bg-slate2">
                    <div
                      className="h-full bg-ozone transition-all"
                      style={{ width: `${confidencePct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Editable review — AI output is a draft, never auto-cataloged.
                  The user can correct any field before "Catalog to atlas". */}
              {review && (
                <div className="space-y-3 border-t border-slate2/60 p-4">
                  <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-ozone/70">
                    // Review &amp; edit before cataloging
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {REVIEW_TEXT_FIELDS.map(({ key, label, icon: Icon }) => (
                      <label
                        key={key}
                        className="block border border-slate2/40 bg-void/50 px-3 py-2"
                      >
                        <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                          <Icon className="h-2.5 w-2.5" /> {label}
                        </span>
                        <input
                          type="text"
                          value={review[key]}
                          onChange={(e) => setReviewField(key, e.target.value)}
                          placeholder="Unknown"
                          className="mt-1 w-full bg-transparent font-mono text-[12px] text-silver outline-none placeholder:text-dim/40"
                        />
                      </label>
                    ))}

                    <label className="block border border-slate2/40 bg-void/50 px-3 py-2">
                      <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                        <AlertTriangle className="h-2.5 w-2.5" /> Sector
                      </span>
                      <select
                        value={review.industry_sector}
                        onChange={(e) => setReviewField('industry_sector', e.target.value)}
                        className="mt-1 w-full bg-transparent font-mono text-[12px] text-silver outline-none"
                      >
                        {Object.entries(SECTOR_LABELS).map(([value, label]) => (
                          <option key={value} value={value} className="bg-void text-silver">
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block border border-slate2/40 bg-void/50 px-3 py-2">
                      <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                        <MapPin className="h-2.5 w-2.5" /> Surface
                      </span>
                      <select
                        value={review.surface_type}
                        onChange={(e) => setReviewField('surface_type', e.target.value)}
                        className="mt-1 w-full bg-transparent font-mono text-[12px] text-silver outline-none"
                      >
                        {SURFACE_TYPES.map((value) => (
                          <option key={value} value={value} className="bg-void text-silver">
                            {metaFor(value).label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block border border-slate2/40 bg-void/50 px-3 py-2">
                    <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                      <Flag className="h-2.5 w-2.5" /> Harm tags (comma-separated)
                    </span>
                    <input
                      type="text"
                      value={review.harm_tags.join(', ')}
                      onChange={(e) =>
                        setReviewField(
                          'harm_tags',
                          e.target.value
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean),
                        )
                      }
                      placeholder="e.g. greenwashing, predatory_targeting"
                      className="mt-1 w-full bg-transparent font-mono text-[12px] text-silver outline-none placeholder:text-dim/40"
                    />
                  </label>

                  <label className="block border border-slate2/40 bg-void/50 px-3 py-2">
                    <span className="font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                      Notes
                    </span>
                    <textarea
                      value={review.notes}
                      onChange={(e) => setReviewField('notes', e.target.value)}
                      rows={3}
                      className="mt-1 w-full resize-y bg-transparent font-mono text-[11px] leading-relaxed text-silver outline-none placeholder:text-dim/40"
                    />
                  </label>

                  {detection.visible_text && (
                    <div className="border border-slate2/40 bg-void/50 px-3 py-2">
                      <div className="font-mono text-[8px] uppercase tracking-[0.15em] text-dim">
                        // AI-read visible text (reference only)
                      </div>
                      <p className="mt-1 font-mono text-[11px] leading-relaxed text-silver/85">
                        {detection.visible_text}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Location step */}
            <div className="border border-slate2 bg-card">
              <div className="flex items-center gap-2 border-b border-slate2 px-4 py-2.5">
                <Navigation className="h-3.5 w-3.5 text-ozone" />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-silver/60">
                  Step 04 — Confirm location
                </span>
              </div>
              <div className="space-y-3 p-4">
                {photoSource === 'exif' && photoCoords ? (
                  <div className="flex items-center gap-2 border border-ozone/40 bg-ozone/5 px-3 py-2">
                    <CheckCircle2 className="h-4 w-4 text-ozone" />
                    <span className="font-mono text-[11px] text-silver">GPS from photo EXIF</span>
                    <span className="ml-auto font-mono text-[10px] tabular text-ozone">
                      {photoCoords.lat.toFixed(5)}, {photoCoords.lng.toFixed(5)}
                    </span>
                  </div>
                ) : photoCoords ? (
                  <div className="flex items-center gap-2 border border-ozone/40 bg-ozone/5 px-3 py-2">
                    <MapPin className="h-4 w-4 text-ozone" />
                    <span className="font-mono text-[11px] text-silver">
                      {photoSource === 'search' ? 'Search result' : 'Manual'}
                    </span>
                    <span className="ml-auto font-mono text-[10px] tabular text-ozone">
                      {photoCoords.lat.toFixed(5)}, {photoCoords.lng.toFixed(5)}
                    </span>
                  </div>
                ) : (
                  <div>
                    <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.15em] text-flare/80">
                      No GPS in photo — search for the place
                    </div>
                    <PlaceSearch
                      onSelect={(r) => {
                        setPhotoCoords({ lat: r.lat, lng: r.lng });
                        setPhotoSource('search');
                      }}
                    />
                  </div>
                )}
                <details className="group">
                  <summary className="cursor-pointer font-mono text-[9px] uppercase tracking-[0.2em] text-silver/40 transition-colors hover:text-ozone">
                    Enter coordinates manually
                  </summary>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Latitude"
                      defaultValue={photoCoords?.lat ?? ''}
                      onChange={(e) => {
                        const lat = parseFloat(e.target.value);
                        setPhotoCoords((c) => ({
                          lat: isNaN(lat) ? (c?.lat ?? 0) : lat,
                          lng: c?.lng ?? 0,
                        }));
                        setPhotoSource('manual');
                      }}
                      className="w-full border border-slate2 bg-void px-2 py-1.5 font-mono text-[11px] text-silver outline-none focus:border-ozone"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Longitude"
                      defaultValue={photoCoords?.lng ?? ''}
                      onChange={(e) => {
                        const lng = parseFloat(e.target.value);
                        setPhotoCoords((c) => ({
                          lat: c?.lat ?? 0,
                          lng: isNaN(lng) ? (c?.lng ?? 0) : lng,
                        }));
                        setPhotoSource('manual');
                      }}
                      className="w-full border border-slate2 bg-void px-2 py-1.5 font-mono text-[11px] text-silver outline-none focus:border-ozone"
                    />
                  </div>
                </details>
              </div>
            </div>

            {/* Catalog action */}
            {cataloged ? (
              <div className="relative flex flex-col items-center gap-3 border border-ozone/40 bg-ozone/5 py-8">
                <Crosshair className="absolute left-2 top-2 h-3 w-3 text-ozone/50" />
                <Crosshair className="absolute right-2 top-2 h-3 w-3 text-ozone/50" />
                <Crosshair className="absolute left-2 bottom-2 h-3 w-3 text-ozone/50" />
                <Crosshair className="absolute right-2 bottom-2 h-3 w-3 text-ozone/50" />
                <CheckCircle2 className="h-8 w-8 text-ozone" />
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-silver">
                  Cataloged to atlas
                </span>
                {cataloged.title && (
                  <span className="font-mono text-[10px] text-dim">{cataloged.title}</span>
                )}
                {cataloged.photoFailures > 0 && (
                  <span
                    data-testid="photo-failure-notice"
                    className="flex items-center gap-1.5 border border-flare/40 bg-flare/5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-flare"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {cataloged.photoFailures} photo{cataloged.photoFailures > 1 ? 's' : ''} failed
                    to attach to the gallery
                  </span>
                )}
                {!isAuthenticated && !isLoadingAuth && (
                  <span
                    data-testid="signed-out-notice"
                    className="px-4 text-center font-mono text-[10px] leading-relaxed text-flare"
                  >
                    Submitted for moderation. Pending records are visible only to their creator, so
                    sign in to open this one.{' '}
                    <Link
                      to={`/login?returnTo=${encodeURIComponent(`/location/${cataloged.id}`)}`}
                      className="underline"
                    >
                      Sign in
                    </Link>
                  </span>
                )}
                <Link
                  to={`/location/${cataloged.id}`}
                  className="group flex w-full items-center justify-between gap-2 border-2 border-ozone bg-ozone px-5 py-4 font-mono text-[13px] font-bold uppercase tracking-[0.2em] text-void transition-colors hover:bg-flare hover:border-flare"
                >
                  <span className="flex items-center gap-2">
                    &gt; page · {cataloged.id?.slice(-8) || 'detail'}
                  </span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className="flex min-h-11 items-center gap-1.5 px-2 font-mono text-[10px] uppercase tracking-[0.2em] text-silver/60 transition-colors hover:text-ozone"
                >
                  <RotateCcw className="h-3 w-3" /> Scan another
                </button>
              </div>
            ) : (
              <button
                onClick={catalogLocation}
                disabled={cataloging || !photoCoords}
                className="flex w-full items-center justify-center gap-2 border border-slate2 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-silver transition-colors hover:border-ozone hover:text-ozone disabled:opacity-40"
              >
                {cataloging ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Cataloging…
                  </>
                ) : !photoCoords ? (
                  <>
                    <MapPin className="h-4 w-4" /> Set location to catalog
                  </>
                ) : (
                  <>
                    <MapPin className="h-4 w-4" /> Catalog to atlas
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}
