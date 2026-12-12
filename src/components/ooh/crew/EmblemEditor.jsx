import { RotateCcw } from 'lucide-react';
import EmblemSvg from '@/components/ooh/crew/EmblemSvg';
import {
  COLORS,
  NAME_MAX,
  PATTERNS,
  SHAPES,
  isPatternUnlocked,
  MEDAL_NAME,
} from '@/lib/crewIdentity';

// Radio groups give native keyboard operation (arrow keys, Space) and screen
// reader names. Every option is a 44px+ target with a visible focus ring.
function Group({ legend, children }) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-mono text-[11px] uppercase tracking-[0.2em] text-ozone">
        {legend}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Option({ name, value, checked, onChange, disabled = false, children, swatch = '' }) {
  return (
    <label
      className={`relative flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 border px-3 font-mono text-[12px] uppercase tracking-[0.12em] ${
        checked ? 'border-ozone bg-ozone/15 text-ozone' : 'border-slate2 text-silver/90'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'hover:border-ozone'} focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ozone`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="absolute inset-0 h-full w-full cursor-[inherit] opacity-0"
      />
      {swatch && (
        <span
          aria-hidden="true"
          className="h-4 w-4 border border-silver/50"
          style={{ background: swatch }}
        />
      )}
      {children}
    </label>
  );
}

export default function EmblemEditor({ state, onChange, onReset }) {
  const { emblem, medals } = state;
  const set = (patch) => onChange({ ...emblem, ...patch });
  const lockedExists = PATTERNS.some((p) => p.locked && !isPatternUnlocked(p.id, medals));
  return (
    <div className="grid gap-8 md:grid-cols-[200px_1fr]">
      <div className="flex flex-col items-center gap-3 md:items-start">
        <div className="border border-slate2 bg-[#050805] p-4">
          <EmblemSvg emblem={emblem} size={168} />
        </div>
        {emblem.name.trim() && (
          <p className="max-w-[200px] break-words font-mono text-[13px] uppercase tracking-[0.12em] text-silver">
            {emblem.name.trim()}
          </p>
        )}
      </div>

      <div className="space-y-6">
        <div>
          <label
            htmlFor="crew-name"
            className="font-mono text-[11px] uppercase tracking-[0.2em] text-ozone"
          >
            Display name (optional)
          </label>
          <input
            id="crew-name"
            type="text"
            value={emblem.name}
            maxLength={NAME_MAX}
            autoComplete="off"
            onChange={(e) => set({ name: e.target.value })}
            className="mt-2 block min-h-11 w-full max-w-xs border border-slate2 bg-black/40 px-3 text-[15px] text-silver focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone"
          />
          <p className="mt-1 text-[13px] text-silver/70">
            Up to {NAME_MAX} characters. Shown only to you, on this device.
          </p>
        </div>

        <Group legend="Shape">
          {SHAPES.map((s) => (
            <Option
              key={s.id}
              name="crew-shape"
              value={s.id}
              checked={emblem.shape === s.id}
              onChange={(v) => set({ shape: v })}
            >
              {s.label}
            </Option>
          ))}
        </Group>

        <Group legend="Pattern">
          {PATTERNS.map((p) => {
            const open = isPatternUnlocked(p.id, medals);
            return (
              <Option
                key={p.id}
                name="crew-pattern"
                value={p.id}
                checked={emblem.pattern === p.id}
                disabled={!open}
                onChange={(v) => set({ pattern: v })}
              >
                {p.label}
                {!open && <span className="text-[10px] normal-case tracking-normal">(locked)</span>}
              </Option>
            );
          })}
        </Group>
        {lockedExists && (
          <p className="-mt-3 text-[13px] text-silver/70">
            The Meridian pattern unlocks with the “{MEDAL_NAME}” medal. Finish the practice map
            below to earn it.
          </p>
        )}

        <Group legend="Colour">
          {COLORS.map((c) => (
            <Option
              key={c.id}
              name="crew-color"
              value={c.id}
              checked={emblem.color === c.id}
              swatch={c.value}
              onChange={(v) => set({ color: v })}
            >
              {c.label}
            </Option>
          ))}
        </Group>

        <button
          type="button"
          onClick={onReset}
          className="flex min-h-11 items-center gap-2 border border-slate2 px-4 font-mono text-[12px] uppercase tracking-[0.15em] text-silver hover:border-ozone hover:text-ozone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset emblem
        </button>
      </div>
    </div>
  );
}
