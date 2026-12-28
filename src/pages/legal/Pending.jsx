import { IS_DRAFT } from '@/lib/legalConfig';

/** Visible only in draft builds: marks a fact the owner must settle before publication. */
export default function Pending({ children }) {
  if (!IS_DRAFT) return null;
  return (
    <p
      data-testid="legal-pending"
      className="mt-4 max-w-[68ch] border border-flare/60 px-3 py-2 font-mono text-[12px] leading-relaxed text-flare"
    >
      Draft only — owner decision needed before publication: {children}
    </p>
  );
}
