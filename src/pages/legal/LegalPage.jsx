import { Link } from 'react-router-dom';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';
import { useSeo } from '@/lib/seoContext';
import {
  DRAFT_LABEL,
  IS_DRAFT,
  LEGAL_DATE,
  LEGAL_VERSION,
  legalPagesAvailable,
} from '@/lib/legalConfig';

export const BODY = 'max-w-[68ch] text-[16px] leading-[1.7] text-silver/90';
export const H2 = 'mt-12 font-display text-2xl font-bold leading-snug text-silver';
export const H3 = 'mt-8 font-display text-lg font-bold text-silver';
export const LIST = `mt-3 list-disc space-y-2 pl-5 ${BODY}`;
export const LINK =
  'text-ozone underline underline-offset-2 hover:text-flare focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozone';

const NAV = [
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms'],
  ['/contributor-agreement', 'Contributor agreement'],
  ['/request-removal', 'Request removal'],
];

/** Shared structure for the four legal pages: banner, title, version, cross-links. */
export default function LegalPage({ path, title, summary, description, children }) {
  useSeo({ title: `${title} — OOH Earth`, desc: description, noindex: IS_DRAFT });
  const available = legalPagesAvailable();

  return (
    <div className="relative bg-void">
      <Nav />
      <main id="main" className="page-top mx-auto max-w-3xl px-5 pb-16 md:px-8">
        {IS_DRAFT && (
          <div
            role="note"
            data-testid="legal-draft-banner"
            className="mb-6 border border-flare px-3 py-2 text-center font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-flare"
          >
            {DRAFT_LABEL}
          </div>
        )}
        <nav aria-label="Legal pages">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12px] uppercase tracking-[0.12em]">
            {NAV.map(([to, label]) => (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={to === path ? 'page' : undefined}
                  className={`inline-flex min-h-[44px] items-center underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozone ${to === path ? 'text-silver' : 'text-ozone'}`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <h1 className="mt-4 font-display text-4xl font-bold leading-[1.1] text-silver md:text-5xl">
          {title}
        </h1>
        <p className="mt-3 font-mono text-[12px] uppercase tracking-[0.12em] text-dim">
          Version {LEGAL_VERSION} · {LEGAL_DATE}
          {IS_DRAFT ? ' · draft' : ''}
        </p>

        {available ? (
          <>
            <p className={`mt-6 ${BODY}`}>{summary}</p>
            {children}
          </>
        ) : (
          <p className={`mt-6 ${BODY}`}>
            This page is not available yet. Please contact us through the{' '}
            <Link to="/contact" className={LINK}>
              contact page
            </Link>
            .
          </p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
