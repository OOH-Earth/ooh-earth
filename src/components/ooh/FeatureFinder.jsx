import { useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import {
  FEATURES,
  SANDBOX_LABEL,
  searchFeatures,
  starterFeatures,
  visibleFeatures,
} from '@/lib/featureRegistry';

// "Find a feature": a small combobox over the destination registry. It searches app pages only
// (never records, people or external sites), makes no network request, sends no analytics and
// navigates only to registry paths. Sandbox destinations appear only in a flagged build and are
// always labelled as a simulated preview.
const ALLOWED = new Set(FEATURES.map((f) => f.to));

/** @param {{ features?: any[] }} props */
export default function FeatureFinder({ features }) {
  const list = useMemo(() => features ?? visibleFeatures(), [features]);
  const navigate = useNavigate();
  const uid = useId();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const typed = query.trim().length > 0;
  const results = useMemo(
    () => (typed ? searchFeatures(query, list) : starterFeatures(list)),
    [typed, query, list],
  );
  const listId = `${uid}-list`;
  const optId = (i) => `${uid}-opt-${i}`;
  const showList = open && (results.length > 0 || typed);
  const idx = Math.min(active, Math.max(results.length - 1, 0));

  const go = (f) => {
    if (!f || !ALLOWED.has(f.to)) return;
    setOpen(false);
    setQuery('');
    navigate(f.to);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) =>
        results.length ? (Math.min(i, results.length - 1) + 1) % results.length : 0,
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive((i) =>
        results.length
          ? (Math.min(i, results.length - 1) - 1 + results.length) % results.length
          : 0,
      );
    } else if (e.key === 'Enter') {
      if (showList && results[idx]) {
        e.preventDefault();
        go(results[idx]);
      }
    } else if (e.key === 'Escape') {
      // First Escape closes the list, a second clears the text. Never leaves focus.
      if (open) {
        e.preventDefault();
        setOpen(false);
      } else if (query) {
        e.preventDefault();
        setQuery('');
      }
    }
  };

  return (
    <section
      data-tour="finder"
      aria-label="Find a feature"
      className="mx-auto w-full max-w-xl px-4 py-4 md:px-0"
    >
      <label
        htmlFor={`${uid}-input`}
        className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-ozone"
      >
        Find a feature
      </label>
      <div className="relative">
        <div className="flex items-center gap-2 border border-slate2 bg-card px-3 focus-within:border-ozone">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-dim" />
          <input
            ref={inputRef}
            id={`${uid}-input`}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList && results[idx] ? optId(idx) : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Try: map, scanner, report"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            className="min-h-[44px] w-full bg-transparent py-2 font-display text-[14px] text-silver placeholder:text-dim focus:outline-none"
          />
        </div>
        {showList && (
          <ul
            id={listId}
            role="listbox"
            aria-label={typed ? 'Matching features' : 'Popular features'}
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto border border-slate2 bg-void shadow-lg"
          >
            {results.length === 0 ? (
              <li role="presentation" className="px-3 py-3 text-[13px] text-dim">
                No feature matches &ldquo;{query.trim()}&rdquo;. Try &ldquo;map&rdquo;,
                &ldquo;scanner&rdquo; or &ldquo;report&rdquo;.
              </li>
            ) : (
              results.map((f, i) => (
                <li
                  key={f.id}
                  id={optId(i)}
                  role="option"
                  aria-selected={i === idx}
                  // mousedown (not click) so the input's blur does not close the list first
                  onMouseDown={(e) => {
                    e.preventDefault();
                    go(f);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex min-h-[44px] cursor-pointer flex-col justify-center px-3 py-2 ${
                    i === idx ? 'bg-ozone/15' : ''
                  }`}
                >
                  <span className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-silver">
                    {f.label}
                    {f.sandbox && (
                      <span className="border border-ozone px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-ozone">
                        {SANDBOX_LABEL}
                      </span>
                    )}
                    {f.signIn && (
                      <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-dim">
                        Sign-in needed
                      </span>
                    )}
                  </span>
                  <span className="text-[12px] text-dim">{f.desc}</span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {showList
          ? results.length
            ? `${results.length} feature${results.length > 1 ? 's' : ''} available`
            : 'No matching features'
          : ''}
      </p>
    </section>
  );
}
