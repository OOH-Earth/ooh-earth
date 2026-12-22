import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, ImagePlus, LocateFixed, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { validateImageFile } from '@/lib/validateUpload';
import { compressImage } from '@/lib/imageCompress';
import { MAX_NOTE_CHARS, MAX_PHOTOS } from '@/lib/observations/limits';
import { categoriesFor, categoryField, PUBLICATION_PERMISSIONS } from '@/lib/observations/taxonomy';
import { gridCell, POSITION_POLICY, validateCoordinates } from '@/lib/observations/location';
import { screenPollutionText } from '@/lib/observations/neutralText';
import { looksLikeCoordinates } from '@/lib/observations/mockBackend';
import {
  AI_CONFIDENCE_NOTE,
  AI_LABEL,
  APPROVAL_LABEL,
  mockDescribePollution,
  mockSuggestWildlife,
  normaliseAiSuggestion,
} from '@/lib/observations/aiDraft';
import {
  initialPhotos,
  photosReducer,
  photosSubmittable,
  photoSummary,
} from '@/lib/observations/photoState';
import { backend, DOMAIN_COPY, drafts, errorMessage } from './observationRuntime';

const STEPS = ['notice', 'photos', 'where', 'details', 'review'];
const STEP_TITLES = {
  notice: 'Before you start',
  photos: 'Photos',
  where: 'Where',
  details: 'Details',
  review: 'Review and send',
};
const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const field =
  'w-full min-h-[44px] border border-slate2 bg-void px-3 py-2 text-[14px] text-silver placeholder:text-dim/60 focus:border-ozone';
const btn =
  'inline-flex min-h-[44px] items-center justify-center gap-2 border px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const btnPrimary = `${btn} border-ozone bg-ozone text-void hover:bg-flare hover:border-flare`;
const btnGhost = `${btn} border-slate2 text-silver hover:border-ozone hover:text-ozone`;

export default function ObservationCapture({ domain, open, onClose, onSaved }) {
  const copy = DOMAIN_COPY[domain];
  const policy = POSITION_POLICY[domain];
  const { user } = useAuth();
  const owner = user?.id ? String(user.id) : '';
  const ctx = useMemo(
    () => (owner ? { userId: owner, role: user?.role } : null),
    [owner, user?.role],
  );

  const panelRef = useRef(null);
  const headingRef = useRef(null);
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  useFocusTrap(panelRef, open, { label: `Add ${copy.title.toLowerCase()} observation` });

  const [step, setStep] = useState('notice');
  const [opId, setOpId] = useState(newId);
  const [photos, dispatch] = useReducer(photosReducer, initialPhotos);
  const photosRef = useRef(photos); // latest photo state, including picks not yet rendered
  photosRef.current = photos;
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [geoMsg, setGeoMsg] = useState('');
  const [requested, setRequested] = useState(policy.default);
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [observedAt, setObservedAt] = useState('');
  const [permission, setPermission] = useState('private');
  const [ai, setAi] = useState(null); // normalised suggestion, or null
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [saveState, setSaveState] = useState('');
  const files = useRef(new Map()); // photo id -> File, kept out of React state
  const pendingSave = useRef(null);

  const reset = useCallback(() => {
    setStep('notice');
    setOpId(newId());
    dispatch({ type: 'reset' });
    files.current = new Map();
    setLat('');
    setLng('');
    setGeoMsg('');
    setRequested(policy.default);
    setCategory('');
    setNote('');
    setObservedAt('');
    setPermission('private');
    setAi(null);
    setAiError('');
    setReviewed(false);
    setError('');
    setResult(null);
    setSaveState('');
  }, [policy.default]);

  // Closing from the saved screen starts fresh next time, instead of reopening on the old result.
  const handleClose = useCallback(() => {
    pendingSave.current?.(); // flush a debounced draft save before leaving
    if (result) reset();
    onClose();
  }, [result, reset, onClose]);

  // Account isolation: when the signed-in account changes, nothing from the previous one remains.
  const lastOwner = useRef(owner);
  useEffect(() => {
    if (lastOwner.current !== owner) {
      lastOwner.current = owner;
      reset();
    }
  }, [owner, reset]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && handleClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, handleClose]);

  useEffect(() => {
    if (open) headingRef.current?.focus();
  }, [step, open]);

  // Autosave (text and choices only; photos are not stored in a draft).
  useEffect(() => {
    pendingSave.current = null; // never flush a save left over from an earlier state
    if (!open || !owner || step === 'done' || result) return undefined;
    const has = category || note || lat || lng || photos.items.length;
    if (!has) return undefined;
    const doSave = () => {
      pendingSave.current = null;
      const r = drafts.save(owner, {
        id: opId,
        domain,
        client_operation_id: opId,
        category,
        note,
        observed_at: observedAt,
        publication_permission: permission,
        requested_position: requested,
        photo_meta: photos.items.map((p) => ({ name: p.name, size: p.size })),
        ai_used: !!ai,
        contributor_reviewed: reviewed,
      });
      setSaveState(
        r.ok
          ? 'Simulated draft saved in this browser only. Your position is not saved.'
          : r.error === 'too_many_drafts'
            ? 'Draft limit reached. Discard an older draft from the first step to save this one.'
            : 'Could not save a draft on this device.',
      );
    };
    pendingSave.current = doSave; // closing flushes this, so the last edit is not lost
    const t = setTimeout(doSave, 500);
    return () => clearTimeout(t);
  }, [
    open,
    owner,
    step,
    result,
    opId,
    domain,
    category,
    note,
    observedAt,
    permission,
    requested,
    lat,
    lng,
    photos.items,
    ai,
    reviewed,
  ]);

  const [draftsTick, setDraftsTick] = useState(0); // bumps on every remove, even if the status text is unchanged
  const myDrafts = useMemo(
    () =>
      open && owner ? drafts.list(owner).filter((d) => d.domain === domain && d.id !== opId) : [],
    [open, owner, domain, opId, saveState, draftsTick],
  );

  const resume = (d) => {
    dispatch({ type: 'reset' }); // photos from another draft must not follow into this one
    files.current = new Map();
    setOpId(d.id);
    setCategory(d.category || '');
    setNote(d.note || '');
    setObservedAt(d.observed_at || '');
    setPermission(d.publication_permission || 'private');
    setRequested(d.requested_position || policy.default);
    setLat(''); // drafts never store a position: it must be entered again
    setLng('');
    setReviewed(false); // a recovered draft always needs a fresh review
    setAi(null);
    setStep('photos');
  };

  const processFiles = async (list, base = photosRef.current) => {
    const picked = [...list].map((f) => ({ id: newId(), f }));
    const action = {
      type: 'add',
      files: picked.map(({ id, f }) => ({
        id,
        name: f.name,
        size: f.size,
        lastModified: f.lastModified,
      })),
    };
    // Only files the reducer actually queued are processed: duplicates, files over the cap and
    // oversized files are never validated, compressed or held in memory.
    const queued = new Set(
      photosReducer(base, action)
        .items.filter((p) => p.status === 'queued')
        .map((p) => p.id),
    );
    const accepted = picked.filter(({ id }) => queued.has(id));
    photosRef.current = photosReducer(base, action); // two quick picks must see each other's result
    for (const { id, f } of accepted) files.current.set(id, f);
    dispatch(action);
    for (const { id, f } of accepted) {
      dispatch({ type: 'processing', id });
      try {
        const v = await validateImageFile(f);
        if (!v.ok) throw new Error(v.error || 'That photo cannot be used.');
        const out = await compressImage(f); // re-encodes, which drops EXIF for JPEG/PNG/WebP; throws rather than pass the original
        // The photo may have been removed (or the form reset) while it was processing.
        if (files.current.has(id)) files.current.set(id, out);
        dispatch({ type: 'ready', id, previewUrl: null }); // no preview is rendered, so no blob URL is created
      } catch (e) {
        dispatch({ type: 'failed', id, error: e?.message || 'That photo cannot be used.' });
      }
    }
  };

  const useMyLocation = () => {
    setGeoMsg('');
    if (!navigator.geolocation)
      return setGeoMsg('This device cannot share its location. Enter it below.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => setGeoMsg('Location was not shared. Enter it below.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const coords = validateCoordinates(lat, lng);
  const cell =
    domain === 'pollution' && coords.ok && POSITION_POLICY.pollution.cellDeg
      ? gridCell(coords.lat, coords.lng, POSITION_POLICY.pollution.cellDeg)
      : null;
  const wording = domain === 'pollution' ? screenPollutionText(note) : { flagged: false };
  const coordInNote = looksLikeCoordinates(note);
  const sum = photoSummary(photos);
  const detailsOk = !!category && note.length <= MAX_NOTE_CHARS;
  const stepOk = {
    notice: true,
    photos: photosSubmittable(photos),
    where: coords.ok,
    details: detailsOk,
    review: !ai || reviewed,
  };

  const askAi = async () => {
    setAiError('');
    setAiBusy(true);
    try {
      const raw =
        domain === 'wildlife'
          ? mockSuggestWildlife({ photoId: photos.aiPhotoId })
          : mockDescribePollution({ photoId: photos.aiPhotoId });
      setAi(normaliseAiSuggestion(domain, raw));
      setReviewed(false);
    } catch (e) {
      setAiError(e?.message || 'No suggestion available.');
    } finally {
      setAiBusy(false);
    }
  };

  const submit = async () => {
    setError('');
    if (!ctx) return setError(errorMessage('auth_required'));
    setBusy(true);
    try {
      const rec = backend.submit(ctx, domain, {
        client_operation_id: opId,
        category,
        note,
        photos: photos.items
          .filter((p) => p.status === 'ready')
          .map((p) => ({ id: p.id, name: p.name, size: p.size })),
        position: { lat: coords.lat, lng: coords.lng },
        requested_position: requested,
        publication_permission: permission,
        observed_at: observedAt ? new Date(observedAt).toISOString() : undefined,
        ai: ai || undefined,
        contributor_reviewed: ai ? reviewed : undefined,
      });
      pendingSave.current = null;
      drafts.remove(owner, opId);
      setResult(rec);
      setStep('done');
      onSaved?.(rec);
    } catch (e) {
      setError(errorMessage(e?.code)); // the draft stays; nothing was sent
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const idx = STEPS.indexOf(step);
  const catLabel = categoryField(domain) === 'taxon_group' ? 'Group' : 'Category';

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-end justify-center bg-black/70 sm:items-center"
      data-testid="observation-capture"
    >
      <div
        ref={panelRef}
        className="relative flex max-h-[94vh] w-full flex-col overflow-hidden border border-slate2 bg-void text-silver sm:max-w-xl"
      >
        <div className="flex items-center justify-between border-b border-slate2/60 px-4 py-3">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-ozone">
              // {copy.title} · {step === 'done' ? 'Saved' : `Step ${idx + 1} of ${STEPS.length}`}
            </span>
            {/* Present in every state (sign-in, steps, saved): the preview is always labelled. */}
            <span
              data-testid="capture-simulated"
              className="border border-ozone px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-ozone"
            >
              Simulated preview
            </span>
          </span>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="flex h-[44px] w-[44px] items-center justify-center border border-slate2/60 text-dim hover:border-flare hover:text-flare"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {!owner ? (
            <div data-testid="signin-required">
              <h2 ref={headingRef} tabIndex={-1} className="font-display text-[18px] font-semibold">
                Sign in to add an observation
              </h2>
              <p className="mt-2 text-[13px] text-dim">
                This is a simulated preview: nothing is sent to a server. Drafts stay in this
                browser only.
              </p>
              <Link to="/login" className={`${btnPrimary} mt-4`}>
                Sign in
              </Link>
            </div>
          ) : step === 'done' ? (
            <div data-testid="saved-pending">
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="flex items-center gap-2 font-display text-[18px] font-semibold"
              >
                <CheckCircle2 className="h-5 w-5 text-ozone" aria-hidden="true" /> Saved. Waiting
                for review.
              </h2>
              <p className="mt-2 text-[13px]">
                This entry is not public. It stays visible only to you until a moderator reviews it.
              </p>
              <p className="mt-2 text-[12px] text-flare" data-testid="simulated-save">
                Simulated: nothing was uploaded or sent anywhere. This demo entry lives only in this
                browser tab's memory and disappears when you reload.
              </p>
              <p className="mt-2 text-[12px] text-dim">{APPROVAL_LABEL}</p>
              <p className="mt-2 text-[12px] text-dim">
                If you send something again after a failure, a second report might be created.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className={btnPrimary} onClick={handleClose}>
                  View my submissions
                </button>
                <button className={btnGhost} onClick={reset}>
                  Add another
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2 ref={headingRef} tabIndex={-1} className="font-display text-[18px] font-semibold">
                {STEP_TITLES[step]}
              </h2>

              {step === 'notice' && (
                <div className="mt-3 space-y-3">
                  <p
                    role="note"
                    data-testid={`${domain}-notice`}
                    className="border border-ozone/50 bg-ozone/5 p-3 text-[13px]"
                  >
                    {copy.notice}
                  </p>
                  <p className="text-[12px] text-dim">
                    This is a draft tool for documenting what you see. It is not an official
                    reporting channel and nothing here is verified.
                  </p>
                  {myDrafts.length > 0 && (
                    <div data-testid="draft-list">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-dim">
                        Drafts on this device
                      </p>
                      {myDrafts.map((d) => (
                        <div key={d.id} className="mt-2 flex gap-2">
                          <button
                            className={`${btnGhost} min-w-0 flex-1 justify-between normal-case tracking-normal`}
                            onClick={() => resume(d)}
                          >
                            <span className="truncate">
                              {d.note ? d.note.slice(0, 40) : 'Untitled draft'}
                            </span>
                            <span className="text-dim">Resume</span>
                          </button>
                          <button
                            className={btnGhost}
                            aria-label={`Discard draft ${d.note ? d.note.slice(0, 20) : 'untitled'}`}
                            onClick={() => {
                              drafts.remove(owner, d.id);
                              setDraftsTick((n) => n + 1);
                              setSaveState('Draft discarded.');
                            }}
                          >
                            Discard
                          </button>
                        </div>
                      ))}
                      <p className="mt-1 text-[11px] text-dim">
                        Photos are not kept in a draft. Add them again after resuming.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {step === 'photos' && (
                <div className="mt-3 space-y-3">
                  <p className="text-[13px] text-dim">
                    Add up to {MAX_PHOTOS} photos. Photos are processed on this device only in this
                    sandbox; nothing is uploaded.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button className={btnGhost} onClick={() => fileRef.current?.click()}>
                      <ImagePlus className="h-4 w-4" aria-hidden="true" /> Choose photos
                    </button>
                    <button className={btnGhost} onClick={() => cameraRef.current?.click()}>
                      <Camera className="h-4 w-4" aria-hidden="true" /> Take a photo
                    </button>
                  </div>
                  <input
                    ref={fileRef}
                    data-testid="photo-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                    multiple
                    hidden
                    aria-label="Choose photos"
                    onChange={(e) => {
                      processFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={cameraRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    hidden
                    aria-label="Take a photo"
                    onChange={(e) => {
                      processFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <p role="status" aria-live="polite" className="text-[12px] text-dim">
                    {sum.total} of {MAX_PHOTOS} added · {sum.ready} ready
                    {sum.failed ? ` · ${sum.failed} failed` : ''}
                    {photos.notice ? ` · ${photos.notice}` : ''}
                  </p>
                  <ul className="space-y-2" data-testid="photo-list">
                    {photos.items.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 border border-slate2/60 p-2 text-[12px]"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {p.name} · {p.status}
                          {p.error ? `: ${p.error}` : ''}
                        </span>
                        {/* Retry only when the file was kept (oversized files are never stored) */}
                        {p.status === 'failed' && files.current.has(p.id) && (
                          <button
                            className={`${btnGhost} px-2`}
                            onClick={() => {
                              // Remove first so the duplicate check does not reject the retry.
                              const f = files.current.get(p.id);
                              files.current.delete(p.id);
                              dispatch({ type: 'remove', id: p.id });
                              // Judge the re-add against the state WITHOUT the failed item, or the
                              // duplicate check rejects it and it stays queued forever.
                              if (f)
                                processFiles(
                                  [f],
                                  photosReducer(photos, { type: 'remove', id: p.id }),
                                );
                            }}
                          >
                            Retry
                          </button>
                        )}
                        <button
                          className={`${btnGhost} px-2`}
                          aria-label={`Remove ${p.name}`}
                          onClick={() => {
                            files.current.delete(p.id);
                            if (photos.aiPhotoId === p.id) {
                              // the suggestion described this photo; it no longer applies
                              setAi(null);
                              setReviewed(false);
                            }
                            dispatch({ type: 'remove', id: p.id });
                          }}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {step === 'where' && (
                <div className="mt-3 space-y-3">
                  <button className={btnGhost} onClick={useMyLocation}>
                    <LocateFixed className="h-4 w-4" aria-hidden="true" /> Use my location
                  </button>
                  {geoMsg && (
                    <p role="status" className="text-[12px] text-flare">
                      {geoMsg}
                    </p>
                  )}
                  <label className="block text-[12px] text-dim">
                    Latitude
                    <input
                      className={field}
                      inputMode="decimal"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      aria-describedby="where-help"
                    />
                  </label>
                  <label className="block text-[12px] text-dim">
                    Longitude
                    <input
                      className={field}
                      inputMode="decimal"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      aria-describedby="where-help"
                    />
                  </label>
                  <p id="where-help" className="text-[12px] text-dim">
                    {coords.ok || (!lat && !lng)
                      ? 'Your exact location is kept only in memory until you send, and is not saved in drafts.'
                      : coords.error}
                  </p>
                  {domain === 'wildlife' ? (
                    <p
                      data-testid="wildlife-location-statement"
                      className="border border-slate2 p-3 text-[13px]"
                    >
                      {copy.locationStatement}
                    </p>
                  ) : (
                    <fieldset className="border border-slate2 p-3">
                      <legend className="px-1 font-mono text-[10px] uppercase tracking-[0.2em] text-dim">
                        Public map position
                      </legend>
                      {policy.allowed.map((v) => (
                        <label key={v} className="flex min-h-[44px] items-center gap-2 text-[13px]">
                          <input
                            type="radio"
                            name="pos"
                            checked={requested === v}
                            onChange={() => setRequested(v)}
                          />
                          {v === 'approximate'
                            ? `Approximate area${cell ? `, about ${cell.size_m.north_south} m across` : ''}`
                            : 'Hidden'}
                        </label>
                      ))}
                    </fieldset>
                  )}
                </div>
              )}

              {step === 'details' && (
                <div className="mt-3 space-y-3">
                  <label className="block text-[12px] text-dim">
                    {catLabel}
                    <select
                      className={field}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="">Choose…</option>
                      {categoriesFor(domain).map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[12px] text-dim">
                    Note (optional)
                    <textarea
                      className={`${field} min-h-[96px]`}
                      maxLength={MAX_NOTE_CHARS}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      aria-describedby="note-help"
                    />
                  </label>
                  <p id="note-help" className="text-[12px] text-dim">
                    {note.length} / {MAX_NOTE_CHARS}. Describe only what you can see. Do not put a
                    location in the note.
                  </p>
                  {wording.flagged && (
                    <p
                      role="status"
                      data-testid="wording-warning"
                      className="border border-flare/60 p-2 text-[12px] text-flare"
                    >
                      This wording states a cause, a substance or a danger. Describe only what you
                      can see. A moderator will check the wording.
                    </p>
                  )}
                  {coordInNote && (
                    <p
                      role="status"
                      data-testid="coordinate-warning"
                      className="border border-flare/60 p-2 text-[12px] text-flare"
                    >
                      This note looks like it contains a location. Notes are never shown publicly,
                      but remove it if you did not mean to include one.
                    </p>
                  )}
                  <label className="block text-[12px] text-dim">
                    When did you see it? (optional)
                    <input
                      type="datetime-local"
                      className={field}
                      value={observedAt}
                      onChange={(e) => setObservedAt(e.target.value)}
                    />
                  </label>
                  <label className="block text-[12px] text-dim">
                    Who may see it
                    <select
                      className={field}
                      value={permission}
                      onChange={(e) => setPermission(e.target.value)}
                    >
                      {PUBLICATION_PERMISSIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <section
                    aria-label="AI draft suggestion"
                    className="border border-slate2 p-3"
                    data-testid="ai-panel"
                  >
                    <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-dim">
                      <Sparkles className="h-3 w-3" aria-hidden="true" /> Optional simulated AI
                      draft (no model is called)
                    </p>
                    <p className="mt-1 text-[12px] text-dim">
                      A suggestion is only a draft to help you write. Only one photo is used, and
                      only if you choose it.
                    </p>
                    <fieldset className="mt-2">
                      <legend className="sr-only">Photo to use</legend>
                      {photos.items
                        .filter((p) => p.status === 'ready')
                        .map((p) => (
                          <label
                            key={p.id}
                            className="flex min-h-[44px] items-center gap-2 text-[13px]"
                          >
                            <input
                              type="radio"
                              name="aiphoto"
                              checked={photos.aiPhotoId === p.id}
                              onChange={() => dispatch({ type: 'chooseAiPhoto', id: p.id })}
                            />{' '}
                            {p.name}
                          </label>
                        ))}
                    </fieldset>
                    <button
                      className={`${btnGhost} mt-2`}
                      disabled={!photos.aiPhotoId || aiBusy}
                      onClick={askAi}
                    >
                      {aiBusy ? 'Working…' : 'Get a draft suggestion'}
                    </button>
                    {aiError && (
                      <p role="status" className="mt-2 text-[12px] text-flare">
                        {aiError}
                      </p>
                    )}
                    {ai && (
                      <div className="mt-3 border border-ozone/40 p-2" data-testid="ai-result">
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ozone">
                          {AI_LABEL}
                        </p>
                        <p className="mt-1 text-[12px] text-dim">
                          Result: {ai.outcome.replace('_', ' ')}. {AI_CONFIDENCE_NOTE}
                        </p>
                        {ai.possible_names.length > 0 && (
                          <p className="mt-1 text-[13px]">
                            Possible: {ai.possible_names.join(', ')}
                          </p>
                        )}
                        {ai.draft_text && <p className="mt-1 text-[13px]">{ai.draft_text}</p>}
                        {ai.neutralised && (
                          <p className="mt-1 text-[11px] text-dim">
                            The draft was replaced with neutral wording.
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {ai.draft_text && (
                            <button
                              className={btnGhost}
                              onClick={() => setNote(ai.draft_text.slice(0, MAX_NOTE_CHARS))}
                            >
                              Use as my note
                            </button>
                          )}
                          <button
                            className={btnGhost}
                            onClick={() => {
                              setAi(null);
                              setReviewed(false);
                            }}
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {step === 'review' && (
                <div className="mt-3 space-y-3 text-[13px]">
                  <dl className="space-y-1">
                    <div>
                      <dt className="inline text-dim">{catLabel}: </dt>
                      <dd className="inline">
                        {categoriesFor(domain).find((c) => c.value === category)?.label}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-dim">Photos: </dt>
                      <dd className="inline">{sum.ready}</dd>
                    </div>
                    <div>
                      <dt className="inline text-dim">Note: </dt>
                      <dd className="inline">{note || 'none'}</dd>
                    </div>
                    <div>
                      <dt className="inline text-dim">Public position: </dt>
                      <dd className="inline" data-testid="review-position">
                        {domain === 'wildlife' || requested === 'hidden'
                          ? 'Hidden'
                          : `Approximate area, about ${cell?.size_m.north_south ?? ''} m across`}
                      </dd>
                    </div>
                  </dl>
                  <p className="border border-slate2 p-3 text-[12px]">
                    After you send, this entry is <strong>pending</strong>. It is not public until a
                    moderator approves it (moderation is simulated here). {APPROVAL_LABEL}
                  </p>
                  {ai && (
                    <label className="flex min-h-[44px] items-start gap-2 border border-ozone/40 p-2 text-[13px]">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={reviewed}
                        onChange={(e) => setReviewed(e.target.checked)}
                      />
                      <span>
                        I reviewed this entry and the AI suggestion. The AI suggestion is a draft,
                        not a verified identification or description.
                      </span>
                    </label>
                  )}
                  <p className="text-[12px] text-dim">
                    If sending fails and you try again, a second report might be created.
                  </p>
                  {error && (
                    <p
                      role="alert"
                      data-testid="submit-error"
                      className="border border-flare/60 p-2 text-flare"
                    >
                      {error}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {owner && step !== 'done' && (
          <div className="flex items-center justify-between gap-2 border-t border-slate2/60 px-4 py-3">
            <span className="text-[11px] text-dim" role="status" aria-live="polite">
              {saveState}
            </span>
            <div className="flex gap-2">
              {idx > 0 && (
                <button className={btnGhost} onClick={() => setStep(STEPS[idx - 1])}>
                  Back
                </button>
              )}
              {step !== 'review' ? (
                <button
                  className={btnPrimary}
                  disabled={!stepOk[step]}
                  onClick={() => setStep(STEPS[idx + 1])}
                >
                  Next
                </button>
              ) : (
                <button className={btnPrimary} disabled={busy || !stepOk.review} onClick={submit}>
                  {busy ? 'Sending…' : 'Send for review'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
