import { useState } from 'react';
import { Link } from 'react-router-dom';
import LegalPage, { BODY, H2, LIST, LINK } from './LegalPage';
import Pending from './Pending';
import { CONTACT_EMAIL, REMOVAL_TYPES, buildRemovalMailto } from '@/lib/legalConfig';

const FIELD =
  'mt-1 w-full border border-slate2 bg-void px-3 py-3 text-[16px] text-silver focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozone';

export default function RequestRemoval() {
  const [type, setType] = useState('own');
  const [reference, setReference] = useState('');
  const [contact, setContact] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [prepared, setPrepared] = useState('');

  const onSubmit = (e) => {
    e.preventDefault();
    if (!reference.trim()) {
      setError('Enter the link or ID of the contribution so we can find it.');
      setPrepared('');
      return;
    }
    setError('');
    const href = buildRemovalMailto({ type, reference, details, contact });
    setPrepared(href);
    // Opens the visitor's own email app. Nothing is sent by this site.
    window.location.href = href;
  };

  return (
    <LegalPage
      path="/request-removal"
      title="Request removal"
      description="How to ask OOH Earth to remove a contribution, and what happens next."
      summary="Use this page to report a privacy, copyright, accuracy or safety problem, or to ask us to remove a contribution. You do not need an account. It is separate from deleting your account."
    >
      <h2 className={H2} id="how">
        How this works today
      </h2>
      <p className={`mt-3 ${BODY}`}>
        There is no automatic request system yet. Filling in this form prepares an email to{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>{' '}
        in your own email app. Nothing is sent until you press send there, and this page cannot tell
        whether you did.
      </p>
      <ul className={LIST}>
        <li>
          Do not send identity documents or other sensitive information in the first email. If we
          need to check who you are, we will say what we need and why.
        </li>
        <li>
          For your own contribution, writing from the account email is the simplest check. For
          someone else’s contribution that shows you or your private information, say what is shown
          and where.
        </li>
        <li>
          If an account or contribution belongs to someone under 18, choose that option and tell us
          where to find it. Contributions are for people aged 18 or over.
        </li>
        <li>To have a photo file deleted as well as the record, say so.</li>
        <li>
          If someone is in immediate danger, contact local emergency services first. We are not an
          emergency service.
        </li>
        <li>
          After you send the email we read it, find the record, and may hide, correct or remove it,
          or explain why not. You can reply and ask us to look again.
        </li>
        <li>
          We will review each request. We do not promise a time or an outcome on this draft, and we
          may need to keep some information, for example to deal with a dispute.
        </li>
      </ul>
      <Pending>
        confirm who reads hello@ooh.earth, what response time can honestly be promised, and how
        identity is checked.
      </Pending>

      <h2 className={H2} id="form">
        Prepare your request
      </h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 max-w-[68ch] space-y-5">
        <div>
          <label htmlFor="rr-type" className="font-semibold text-silver">
            What do you need?
          </label>
          <select
            id="rr-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={FIELD}
          >
            {REMOVAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rr-ref" className="font-semibold text-silver">
            Link or ID of the contribution
          </label>
          <input
            id="rr-ref"
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'rr-error' : 'rr-ref-hint'}
            className={FIELD}
            autoComplete="off"
          />
          <p id="rr-ref-hint" className="mt-1 text-[14px] text-dim">
            Copy the address from the record’s page, for example one starting with
            https://oohearth.app/location/.
          </p>
          {error && (
            <p id="rr-error" role="alert" className="mt-1 text-[14px] font-semibold text-flare">
              {error}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="rr-contact" className="font-semibold text-silver">
            How can we reach you? (optional)
          </label>
          <input
            id="rr-contact"
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className={FIELD}
            autoComplete="off"
          />
        </div>
        <div>
          <label htmlFor="rr-details" className="font-semibold text-silver">
            What should we know? (optional)
          </label>
          <textarea
            id="rr-details"
            rows={5}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className={FIELD}
          />
        </div>
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center border border-ozone px-5 py-2 font-mono text-[12px] font-bold uppercase tracking-[0.15em] text-ozone hover:bg-ozone hover:text-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone"
        >
          Open email draft
        </button>
        {prepared && (
          <p data-testid="removal-prepared" className={BODY} role="status">
            Your email app should have opened with a draft. If it did not, write to{' '}
            <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>{' '}
            yourself and include the link or ID. We have not received anything yet.
          </p>
        )}
      </form>

      <h2 className={H2} id="account">
        Deleting your account is different
      </h2>
      <p className={`mt-3 ${BODY}`}>
        To delete your account and the records linked to it, use Delete account on your{' '}
        <Link to="/account" className={LINK}>
          Account page
        </Link>
        . It handles up to 500 records of each type in one run, may report partial failures, and
        keeps payment, subscription, funding and on-chain records. Removal cannot recall copies
        already made, search-engine caches or backups, and open-licence permissions already granted
        are not undone by it. See the{' '}
        <Link to="/privacy#removal" className={LINK}>
          privacy page
        </Link>
        .
      </p>
    </LegalPage>
  );
}
