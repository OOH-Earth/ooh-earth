import { Link } from 'react-router-dom';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';

// Plain-language explainer. Every statement here must stay true to the shipped
// product: "Today" lists only things that exist; "Our direction" is explicitly
// exploratory and promises no feature.
// Funding asks are deliberately NOT on this page (kept separate from onboarding).
const REPO = 'https://github.com/OOH-Earth/ooh-earth';
const UDHR = 'https://www.un.org/en/about-us/universal-declaration-of-human-rights';

// Readability is local to this page (no global typography change): slightly larger,
// higher-contrast body text, a ~68 character measure and clear paragraph spacing.
const BODY = 'max-w-[68ch] text-[17px] leading-[1.75] text-silver/90';
const H2 = 'font-display text-2xl font-bold leading-snug text-silver';
const LINK =
  'text-ozone underline underline-offset-2 hover:text-flare focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone';

const FAQ = [
  {
    q: 'What is OOH Earth?',
    a: 'OOH Earth is an early-stage, open-source app for mapping advertising, street art and the changing use of shared spaces. It is built with a critical-advertising (adbusting) perspective: it treats outdoor advertising as part of the shared visual environment that people can look at closely and discuss.',
  },
  {
    q: 'Who is it for?',
    a: 'Residents, researchers, artists and community groups who want a dated, located record of what appears in their streets. It is not a compliance, audience-measurement or environmental-monitoring tool.',
  },
  {
    q: 'What does it not do?',
    a: 'It does not measure pollution or attention, it does not verify that an advertisement is lawful or unlawful, and its coverage is partial. A record shows what one person saw at one place and time, not a complete survey.',
  },
];

export default function WhatIsOohEarth() {
  return (
    <div className="relative bg-void">
      <Nav />
      <main className="mx-auto max-w-3xl px-5 py-20 md:px-8 md:py-28">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-ozone">// Overview</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-tight tracking-[-0.02em] text-silver md:text-5xl">
          What is OOH Earth?
        </h1>
        <div data-testid="intro" className="mt-6 space-y-5">
          <p className={BODY}>
            OOH Earth is an early-stage, open-source app for mapping advertising, street art and the
            changing use of shared spaces.
          </p>
          <p className={BODY}>
            Add located photographs and notes to help communities understand what occupies public
            space&mdash;and imagine different futures for it.
          </p>
        </div>

        <section aria-labelledby="today" className="mt-14">
          <h2 id="today" className={H2}>
            Today
          </h2>
          <ul className={`mt-4 list-disc space-y-3 pl-5 ${BODY}`}>
            <li>
              A public{' '}
              <Link to="/map" className={LINK}>
                map
              </Link>
              . Records include community submissions and imported reference points.
            </li>
            <li>
              A{' '}
              <Link to="/report" className={LINK}>
                report page
              </Link>{' '}
              for adding a located photograph with optional field notes. New records are pending and
              are not listed publicly unless verified, though anyone who has a photo’s link can open
              the photo. Authorised reviewers, including moderators and administrators, can see
              them, as can their creator if they were signed in.
            </li>
            <li>
              Open-source code under AGPL-3.0, with site content under CC BY-SA 4.0 (details below).
            </li>
          </ul>
        </section>

        <section aria-labelledby="example" className="mt-14">
          <h2 id="example" className={H2}>
            A worked example
          </h2>
          <p className="mt-3 inline-block border border-ozone px-2 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-ozone">
            Illustrative example
          </p>
          <p className={`mt-4 ${BODY}`}>
            This is an illustration of the kind of entry the app is built for, not a real record. A
            resident passes a bus shelter on their usual route, photographs the advertisement on it,
            and adds the street, the date and a short note: &ldquo;Two-sided digital panel, replaced
            poster seen last week.&rdquo; The entry says what was seen, where and when. It does not
            claim who owns the panel, whether it has permission, or how many people look at it.
          </p>
        </section>

        <section aria-labelledby="how" className="mt-14">
          <h2 id="how" className={H2}>
            How to take part
          </h2>
          <ol className={`mt-4 list-decimal space-y-3 pl-5 ${BODY}`}>
            <li>
              Look at the{' '}
              <Link to="/map" className={LINK}>
                public map
              </Link>{' '}
              and see what has been added near you.
            </li>
            <li>
              If you want to add something, use{' '}
              <Link to="/report" className={LINK}>
                the report page
              </Link>
              . If you are asked to sign in, you can{' '}
              <Link to="/register" className={LINK}>
                create an account
              </Link>
              .
            </li>
            <li>
              Only record what you see during a journey you were already making. Do not remove or
              alter advertising, enter private property or take unsafe risks.
            </li>
            <li>
              Tell us what was confusing or missing through the{' '}
              <Link to="/contact" className={LINK}>
                contact page
              </Link>
              .
            </li>
          </ol>
          <p role="note" className={`mt-6 border-l-2 border-ozone pl-4 ${BODY}`}>
            <strong className="font-semibold text-silver">Document with care.</strong> Respect
            people&rsquo;s privacy, avoid exposing contributors or artists to harm, and check local
            access and photography rules. Submitting a record does not authorise changing a site.
          </p>
        </section>

        <section aria-labelledby="direction" className="mt-14">
          <h2 id="direction" className={H2}>
            Our direction
          </h2>
          <p className={`mt-4 ${BODY}`}>
            We want to explore how community knowledge, creative expression and community-controlled
            art spaces can shape the future of public space.
          </p>
          <p className={`mt-4 ${BODY}`}>
            This is a direction we want to explore, not a list of features that exist today.
          </p>
        </section>

        <section aria-labelledby="rights" className="mt-14">
          <h2 id="rights" className={H2}>
            Public space and creative expression
          </h2>
          <p className={`mt-4 ${BODY}`}>
            Our direction draws on freedom of expression, peaceful association and participation in
            cultural life, reflected in Articles 19, 20 and 27 of the{' '}
            <a href={UDHR} className={LINK} rel="noopener noreferrer">
              Universal Declaration of Human Rights
            </a>
            . These principles inform our work; they do not establish permission to use or alter a
            particular site.
          </p>
        </section>

        <section aria-labelledby="faq" className="mt-14">
          <h2 id="faq" className={H2}>
            Questions people ask
          </h2>
          <dl className="mt-4 space-y-6">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="font-display text-lg font-semibold text-silver">{f.q}</dt>
                <dd className={`mt-1 ${BODY}`}>{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="sources" className="mt-14">
          <h2 id="sources" className={H2}>
            Sources and licences
          </h2>
          <p className={`mt-4 ${BODY}`}>
            The code and its licence (AGPL-3.0) are public at{' '}
            <a href={REPO} className={`${LINK} [overflow-wrap:anywhere]`} rel="noopener">
              {REPO}
            </a>
            . Site content is offered under CC BY-SA 4.0; the licence notice is in the same
            repository.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
