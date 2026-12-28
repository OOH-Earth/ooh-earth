import { CONTACT_EMAIL, LEGAL_ROUTES_ENABLED, LEGAL_VERSION } from '@/lib/legalConfig';

// Short notice shown beside every "send" button for photographs and records.
// It is information, not a consent mechanism: a tick box cannot give someone rights they do not
// hold, and nothing about it is stored. It opens in a new tab so a half-finished form is not lost.
// Wording follows option A (contributor keeps copyright; limited operating permission) and is
// DRAFT until the owner chooses the licence model.
const LINK =
  'underline underline-offset-2 hover:text-ozone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozone';

export default function ContributionNotice({ className = '' }) {
  if (!LEGAL_ROUTES_ENABLED)
    return (
      <p
        data-testid="contribution-notice"
        data-notice-version={LEGAL_VERSION}
        className={`text-[12px] leading-relaxed text-darkgray ${className}`}
      >
        Contributions are for people aged 18 or over. Only send photographs you took or may share.
        Sending asks us to review and, if approved, publish them on OOH Earth with the location you
        give. Avoid faces, vehicle plates, private homes and sensitive places. To ask for removal,
        email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    );
  return (
    <p
      data-testid="contribution-notice"
      data-notice-version={LEGAL_VERSION}
      className={`text-[12px] leading-relaxed text-darkgray ${className}`}
    >
      Contributions are for people aged 18 or over. Only send photographs you took or may share.
      Sending asks us to review and, if approved, publish them on OOH Earth with the location you
      give, as set out in the{' '}
      <a href="/contributor-agreement" target="_blank" rel="noopener" className={LINK}>
        contributor agreement
      </a>
      . Avoid faces, vehicle plates, private homes and sensitive places. You can{' '}
      <a href="/request-removal" target="_blank" rel="noopener" className={LINK}>
        ask for removal
      </a>{' '}
      later; see{' '}
      <a href="/privacy" target="_blank" rel="noopener" className={LINK}>
        privacy
      </a>
      .
    </p>
  );
}
