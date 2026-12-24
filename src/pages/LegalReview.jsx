import { useEffect } from 'react';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';

// Owner/legal REVIEW page. Exists only in a build with VITE_LEGAL_REVIEW_PREVIEW=on (staging copy);
// the route is absent from the default build, the menu and the sitemap. Nothing here is effective
// terms. Every statement about what the app does is tied to the code it was checked against;
// everything not established is shown as a bracketed gap, never filled in.

const BODY = 'max-w-[68ch] text-[16px] leading-[1.7] text-silver/90';
const H2 = 'font-display text-2xl font-bold leading-snug text-silver md:text-3xl';
const H3 = 'mt-8 font-display text-lg font-bold text-silver';
const LABEL = 'font-mono text-[11px] uppercase tracking-[0.25em] text-ozone';
const GAP = 'font-mono text-[13px] text-flare';

export const DRAFT_BANNER = 'Draft for owner/legal review—not effective terms';

// What the app does today, checked against the repository at the production line.
// status: VERIFIED (read in code/tests) | NOT SHOWN (no evidence either way) | UNKNOWN
const FACTS = [
  {
    topic: 'Accounts',
    does: 'Sign-in and account creation use the Base44 platform. Browsing the maps does not need an account; filing a report does.',
    source: 'src/pages/Login.jsx, Report.jsx',
    status: 'VERIFIED',
  },
  {
    topic: 'Photos: embedded metadata',
    does: 'Photos are re-drawn in the browser before upload, which drops embedded camera/GPS metadata. The original file is never forwarded: if re-encoding fails the upload stops.',
    source: 'src/lib/imageCompress.js; e2e/image-privacy.spec.ts (synthetic GPS fixture)',
    status: 'VERIFIED',
  },
  {
    topic: 'Locations and notes',
    does: 'The location, address and notes a contributor enters are stored with the record. New records are pending; a moderator marks them verified or rejected. Verified records can be shown publicly with the location entered.',
    source: 'base44/entities/Location.jsonc, base44/functions/moderate',
    status: 'VERIFIED',
  },
  {
    topic: 'AI scanner',
    does: 'When a contributor uses the scanner, the photo is sent for analysis through the Base44 integration. The name of the model provider and its retention are not documented in the repository.',
    source: 'base44/functions/scanAd',
    status: 'PARTLY KNOWN',
  },
  {
    topic: 'Analytics',
    does: 'By code default, app-controlled analytics send nothing unless a grant is stored in the browser, and nothing in the app currently offers that grant. The hosting platform can add its own cookies and session recording that this code cannot switch off. The served build must be checked before any statement is published.',
    source: 'src/lib/analyticsConsent.js',
    status: 'CHECK ON SERVED BUILD',
  },
  {
    topic: 'Third-party requests',
    does: 'Every page of the site loads fonts from Google Fonts and an air-quality reading from Open-Meteo for fixed example locations (not the visitor’s location). These requests send the visitor’s IP address and browser details to those providers. Map tiles and any other providers are not yet inventoried.',
    source: 'Observed in a browser network log of the staging copy',
    status: 'OBSERVED, INVENTORY INCOMPLETE',
  },
  {
    topic: 'Account deletion',
    does: 'Deleting an account removes the records the person created of these types: Location, DigitalBust, FieldCheck, LocationPhoto, QuestCompletion, LeadClaim (up to 500 of each type per run). It keeps Mint, FundingLead, Purchase and Subscription records. It cannot be undone.',
    source: 'base44/functions/deleteMyAccount/handler.ts, src/pages/Account.jsx',
    status: 'VERIFIED',
  },
  {
    topic: 'Removal requests',
    does: 'There is no dedicated takedown form or written process. The Contact page is the only route.',
    source: 'src/App.jsx',
    status: 'VERIFIED',
  },
  {
    topic: 'Licences',
    does: 'Code is AGPL-3.0. The repository notice says non-code material, including project data, is CC BY-SA 4.0. No contributor agreement exists and the app shows no licence statement where photos are submitted, so what contributors have agreed to is not defined today. The footer displays the two licence names.',
    source: 'LICENSE, LICENSE-CONTENT.md, SiteFooter.jsx',
    status: 'VERIFIED',
  },
  {
    topic: 'Wildlife and Pollution',
    does: 'Only a simulated preview exists on the staging copy. It sends and saves nothing on a server. These drafts do not yet describe a live service for them.',
    source: 'PRs #475 / #483',
    status: 'VERIFIED',
  },
  {
    topic: 'Operator, controller, jurisdiction, contact',
    does: 'Not established.',
    source: 'Owner facts below',
    status: 'UNKNOWN',
  },
];

const NOT_PROMISED = [
  'That any record is anonymous, deleted everywhere, or secure in an absolute sense.',
  'That a moderator-approved record is scientifically verified, an identification by an expert, or proof of harm or responsibility.',
  'That duplicates cannot occur.',
  'That a photo or record already shared under an open licence can be recalled from copies made by others.',
  'Any legal status, tax status, charitable status or ownership of every code or content asset.',
];

const CHECKLIST = [
  [
    'D1',
    'Who is the operator and data controller while there is no incorporated entity? Name, country and a contact address are needed before any text can be effective.',
  ],
  [
    'D2',
    'Contributor licence: choose one model. A) contributor keeps copyright and grants a non-exclusive display licence; B) contributor releases photos under CC BY-SA 4.0; C) another model. Counsel should confirm B is compatible with moderation, removal and personal data.',
  ],
  [
    'D3',
    'Is CC BY-SA 4.0 intended to cover photographs and records supplied by contributors, or only project-authored material?',
  ],
  ['D4', 'Is the project open to contributors under 18? The drafts assume adults until decided.'],
  [
    'D5',
    'Removal and correction: who handles requests, at what address, and what response time can honestly be promised?',
  ],
  [
    'D6',
    'Is the hosting platform’s analytics and session recording acceptable, or should it be turned off in the platform dashboard before launch?',
  ],
  [
    'D7',
    'AI scanner: name the provider and retention in the privacy text only once confirmed with the platform.',
  ],
  [
    'D8',
    'Account deletion: accept the 500-record cap and the retained record types, or change the function?',
  ],
  [
    'D9',
    'Wildlife and Pollution: add location rules, hazard guidance and any extra licence wording only when the real feature is approved.',
  ],
  [
    'D10',
    'Authorise professional review of all three texts against the actual jurisdiction. Fiscal-host terms are out of scope until February 2027.',
  ],
];

function Gap({ children }) {
  return <span className={GAP}>[{children}]</span>;
}

function Section({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="pt-12">
      <p className="mb-2 inline-block border border-flare px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-flare">
        {DRAFT_BANNER}
      </p>
      <h2 id={id} className={H2}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function LegalReview() {
  // Never indexed, never treated as a real policy page.
  useEffect(() => {
    document.title = 'Legal drafts for review (not effective terms)';
    // Replace the site-wide robots tag rather than adding a second, conflicting one.
    const existing = document.querySelector('meta[name="robots"]');
    const previous = existing ? existing.getAttribute('content') : null;
    const m =
      existing ||
      document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'robots' }));
    m.setAttribute('content', 'noindex,nofollow');
    return () => {
      if (!existing) m.remove();
      else if (previous !== null) m.setAttribute('content', previous);
    };
  }, []);

  return (
    <div className="relative bg-void">
      <Nav />
      <div
        role="note"
        data-testid="legal-draft-banner"
        className="sticky top-0 z-[60] border-b border-flare bg-void px-4 py-2 text-center font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-flare"
      >
        {DRAFT_BANNER}
      </div>
      <main id="main" className="mx-auto max-w-3xl px-5 pb-16 pt-24 md:px-8">
        <span className={LABEL}>// Review copy</span>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[1.1] text-silver md:text-5xl">
          Contributor agreement, privacy and terms: drafts
        </h1>
        <p className={`mt-4 ${BODY}`}>
          This page is for the project owner and a lawyer to review. It is not a policy, a contract
          or legal advice, and nobody is agreeing to anything by reading it. Live pages are
          unchanged. Gaps are shown like <Gap>this</Gap> and are left empty on purpose.
        </p>

        <nav aria-label="On this page" className="mt-6">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[12px] uppercase tracking-[0.12em]">
            {[
              ['owner-facts', 'Owner facts'],
              ['what-app-does', 'What the app does'],
              ['contributor', 'Contributor agreement'],
              ['privacy', 'Privacy'],
              ['terms', 'Terms'],
              ['not-promised', 'Not promised'],
              ['checklist', 'Decision checklist'],
            ].map(([id, t]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-flex min-h-[44px] items-center text-ozone underline underline-offset-2 hover:text-flare"
                >
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Section id="owner-facts" title="Owner facts, as stated">
          <ul className={`mt-4 list-disc space-y-2 pl-5 ${BODY}`}>
            <li>
              There is no formal team. The idea and design were created by the project founder, who
              is looking for a co-founder.
            </li>
            <li>Arrangements with a fiscal host are deferred until February 2027.</li>
            <li>
              Nothing here states or implies incorporation, charitable status, or ownership of every
              piece of code or content in the project.
            </li>
            <li>
              Operator and controller: <Gap>to be confirmed</Gap>. Country:{' '}
              <Gap>to be confirmed</Gap>. Contact: <Gap>to be confirmed</Gap>.
            </li>
          </ul>
        </Section>

        <Section id="what-app-does" title="What the app does today">
          <p className={`mt-4 ${BODY}`}>
            Each row was checked against the code named in the last column. Wording in the drafts
            below may only claim what is verified here.
          </p>
          <div
            className="mt-4 overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozone"
            role="region"
            aria-label="What the app does, scrollable table"
            tabIndex={0}
          >
            <table className="w-full min-w-[640px] border border-slate2 text-left text-[14px]">
              <caption className="sr-only">
                What the app does, with the evidence for each row
              </caption>
              <thead className="bg-card font-mono text-[11px] uppercase tracking-[0.12em] text-ozone">
                <tr>
                  <th scope="col" className="p-3">
                    Topic
                  </th>
                  <th scope="col" className="p-3">
                    What happens
                  </th>
                  <th scope="col" className="p-3">
                    Checked in
                  </th>
                  <th scope="col" className="p-3">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {FACTS.map((f) => (
                  <tr key={f.topic} className="border-t border-slate2 align-top">
                    <th scope="row" className="p-3 font-semibold text-silver">
                      {f.topic}
                    </th>
                    <td className="p-3 leading-relaxed text-silver/90">{f.does}</td>
                    <td className="p-3 font-mono text-[12px] text-dim">{f.source}</td>
                    <td className="p-3 font-mono text-[11px] font-bold text-flare">{f.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="contributor" title="Contributor agreement (draft outline)">
          <p className={`mt-4 ${BODY}`}>
            No contributor agreement exists today. The model below is a choice for the owner and
            counsel (see D2 and D3), not a recommendation.
          </p>
          <h3 className={H3}>Promises a contributor would make</h3>
          <ul className={`mt-2 list-disc space-y-1 pl-5 ${BODY}`}>
            <li>I took the photograph or have permission to share it.</li>
            <li>
              It does not show faces, vehicle registrations, private interiors or personal data, to
              the best of my knowledge.
            </li>
            <li>The time, place and notes I give are true to the best of my knowledge.</li>
            <li>I did not trespass, climb, or damage anything to take it.</li>
          </ul>
          <h3 className={H3}>What the project may do</h3>
          <ul className={`mt-2 list-disc space-y-1 pl-5 ${BODY}`}>
            <li>Store the submission, hold it as pending, and show it only after review.</li>
            <li>Reject, correct, blur or remove a record. Review is not a check of accuracy.</li>
          </ul>
          <h3 className={H3}>Licence choice (one to be selected)</h3>
          <ol className={`mt-2 list-decimal space-y-2 pl-5 ${BODY}`}>
            <li>
              Contributor keeps copyright and grants <Gap>operator</Gap> a non-exclusive licence to
              store, display and moderate the submission. Release under an open licence only if the
              contributor ticks a separate box.
            </li>
            <li>
              Contributor releases the photo and notes under CC BY-SA 4.0 at submission. Others may
              then copy and adapt them, and that cannot be undone for copies already made.
            </li>
            <li>
              <Gap>another model, from counsel</Gap>
            </li>
          </ol>
          <p className={`mt-4 ${BODY}`}>
            Removal: a contributor can delete their own records through account deletion (see the
            table). Copies already shared under an open licence are outside that.
          </p>
        </Section>

        <Section id="privacy" title="Privacy notice (draft outline)">
          <dl className={`mt-4 space-y-4 ${BODY}`}>
            {[
              ['Who is responsible', <Gap key="a">operator and contact, D1</Gap>],
              [
                'What we collect',
                'Account details from sign-in; the photos, times, locations and notes you submit; scanner results when you use the scanner; payment records only where a purchase or subscription exists. Exact analytics collection is to be confirmed (D6).',
              ],
              [
                'Photos',
                'Embedded camera and GPS metadata is removed in your browser before upload. The location you type or pick is still saved and may be shown publicly once a moderator approves the record.',
              ],
              [
                'Who receives it',
                'The hosting platform (Base44). The AI scanner provider: to be confirmed (D7). Map tile providers: to be confirmed.',
              ],
              [
                'Keeping and deleting',
                'You can delete your account in the Account page. It removes the listed record types and keeps payment, funding and on-chain records. Retention periods: to be confirmed.',
              ],
              [
                'Your rights, complaints, children, transfers',
                <Gap key="b">requires country and operator, D1 and D4</Gap>,
              ],
            ].map(([t, d]) => (
              <div key={t}>
                <dt className="font-semibold text-silver">{t}</dt>
                <dd className="mt-1">{d}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="terms" title="Terms of use (draft outline)">
          <ul className={`mt-4 list-disc space-y-2 pl-5 ${BODY}`}>
            <li>
              The maps and records are community documentation. They are not legal, scientific or
              emergency information.
            </li>
            <li>
              Submit lawful, honest observations. Do not trespass, harass, identify private people,
              or alter advertising structures.
            </li>
            <li>
              Moderators may hold, reject, correct or remove content. Approval means a publication
              check only.
            </li>
            <li>AI suggestions are suggestions and must be checked by you before you submit.</li>
            <li>
              Liability, governing law, disputes, termination: <Gap>counsel, needs D1</Gap>
            </li>
          </ul>
        </Section>

        <Section id="not-promised" title="Statements the drafts deliberately do not make">
          <ul className={`mt-4 list-disc space-y-2 pl-5 ${BODY}`}>
            {NOT_PROMISED.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Section>

        <Section id="checklist" title="Decision checklist for the owner">
          <ol className="mt-4 space-y-3">
            {CHECKLIST.map(([k, q]) => (
              <li key={k} className={`flex gap-3 ${BODY}`}>
                <span className="font-mono text-[12px] font-bold text-ozone">{k}</span>
                <span>{q}</span>
              </li>
            ))}
          </ol>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
