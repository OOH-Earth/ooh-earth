import { useId } from 'react';
import { COLORS, SHAPES, PATTERNS, sanitizeEmblem } from '@/lib/crewIdentity';

// Renders ONLY from a sanitized spec made of curated ids: no arbitrary SVG,
// HTML, URLs or images ever reach the DOM.
const OUTLINE = {
  hex: '60,6 106,33 106,87 60,114 14,87 14,33',
  octagon: '38,8 82,8 112,38 112,82 82,112 38,112 8,82 8,38',
  diamond: '60,6 114,60 60,114 6,60',
  chevron: '12,18 60,6 108,18 108,70 60,114 12,70',
};

function Outline({ shape, ...rest }) {
  return shape === 'circle' ? (
    <circle cx="60" cy="60" r="54" {...rest} />
  ) : (
    <polygon points={OUTLINE[shape]} {...rest} />
  );
}

function Pattern({ id }) {
  const lines = (n, step, horizontal) =>
    Array.from({ length: n }, (_, i) =>
      horizontal ? (
        <line key={i} x1="0" y1={i * step} x2="120" y2={i * step} />
      ) : (
        <line key={i} x1={i * step} y1="0" x2={i * step} y2="120" />
      ),
    );
  switch (id) {
    case 'scan':
      return <g>{lines(16, 8, true)}</g>;
    case 'rings':
      return (
        <g fill="none">
          <circle cx="60" cy="60" r="14" />
          <circle cx="60" cy="60" r="28" />
          <circle cx="60" cy="60" r="42" />
        </g>
      );
    case 'bracket':
      return (
        <g fill="none" strokeWidth="3">
          <path d="M22 40V22H40M80 22H98V40M98 80V98H80M40 98H22V80" />
          <rect x="56" y="56" width="8" height="8" />
        </g>
      );
    case 'meridian':
      return (
        <g fill="none">
          <path d="M60 6V114M6 60H114" />
          <path d="M20 60A40 40 0 0 1 100 60M20 60A40 40 0 0 0 100 60" />
          <path d="M32 32L88 88M88 32L32 88" strokeDasharray="3 5" />
        </g>
      );
    case 'grid':
    default:
      return (
        <g>
          {lines(9, 15, false)}
          {lines(9, 15, true)}
        </g>
      );
  }
}

export default function EmblemSvg({ emblem, size = 160, title = '' }) {
  const uid = useId().replace(/:/g, '');
  // Rendering only: callers pass an already-sanitized emblem; the stand-in medal here just
  // lets every pattern draw. Nothing returned is stored or used to authorise anything.
  const e = sanitizeEmblem(emblem, { firstPerspective: new Date().toISOString() });
  const color = COLORS.find((c) => c.id === e.color).value;
  const shape = SHAPES.find((s) => s.id === e.shape).label;
  const pattern = PATTERNS.find((p) => p.id === e.pattern).label;
  const label =
    title || `Emblem: ${shape}, ${pattern} pattern, ${COLORS.find((c) => c.id === e.color).label}`;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      style={{ maxWidth: '100%', height: 'auto' }}
    >
      <defs>
        <clipPath id={`clip-${uid}`}>
          <Outline shape={e.shape} />
        </clipPath>
      </defs>
      <Outline shape={e.shape} fill={color} fillOpacity="0.1" stroke={color} strokeWidth="3" />
      <g clipPath={`url(#clip-${uid})`} stroke={color} strokeOpacity="0.55" strokeWidth="1.5">
        <Pattern id={e.pattern} />
      </g>
      <rect
        x="52"
        y="52"
        width="16"
        height="16"
        transform="rotate(45 60 60)"
        fill="none"
        stroke={color}
        strokeWidth="3"
      />
      <circle cx="60" cy="60" r="3.5" fill={color} />
    </svg>
  );
}
