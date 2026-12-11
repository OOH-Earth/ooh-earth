import { Link } from 'react-router-dom';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';

// Plain-language explainer. Every statement here must stay true to the shipped
// product; "Today" lists only things that exist, "Not yet" lists what does not.
// Funding asks are deliberately NOT on this page (kept separate from onboarding).
const REPO = 'https://github.com/OOH-Earth/ooh-earth';

const FAQ = [
  {
    q: 'What is OOH Earth?',
    a: 'OOH Earth is an early-stage, open-source app for mapping and documenting advertising, street art and other visual features of public space. It is built with a critical-advertising (adbusting) perspective: it treats outdoor advertising as part of the shared visual environment that people can look at closely and discuss.',
  },
  {
    q: 'Who is it for?',
    a: 'Residents, researchers, artists and community groups who want a dated, located record of what appears in their streets. It is not a compliance, audience-measurement or environmental-monitoring tool.',
  },
  {
    q: 'What exists today?',
    a: 'A public map and a feed of field captures (photos of advertising and graffiti with a place and a date), and open-source code released under AGPL-3.0 with site content under CC BY-SA 4.0.',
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
        <p className="mt-6 text-base leading-relaxed text-silver/80">
          OOH Earth is an early-stage, open-source app for mapping and documenting advertising and
          street art in public space, with a critical-advertising perspective. People add dated,
          located photos and notes of what they saw while out lawfully, and the results appear on a
          public map.
        </p>

        <section aria-labelledby="example" className="mt-12">
          <h2 id="example" className="font-display text-2xl font-bold text-silver">
            A worked example
          </h2>
          <p className="mt-3 text-base leading-relaxed text-silver/80">
            This is an illustration of the kind of entry the app is built for, not a real record. A
            resident passes a bus shelter on their usual route, photographs the advertisement on it,
            and adds the street, the date and a short note: &ldquo;Two-sided digital panel, replaced
            poster seen last week.&rdquo; The entry says what was seen, where and when. It does not
            claim who owns the panel, whether it has permission, or how many people look at it.
          </p>
        </section>

        <section aria-labelledby="how" className="mt-12">
          <h2 id="how" className="font-display text-2xl font-bold text-silver">
            How to take part
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-base leading-relaxed text-silver/80">
            <li>
              Look at the{' '}
              <Link to="/map" className="text-ozone underline">
                public map
              </Link>{' '}
              and see what has been added near you.
            </li>
            <li>
              If you want to add something, use{' '}
              <Link to="/report" className="text-ozone underline">
                the report page
              </Link>
              . If you are asked to sign in, you can{' '}
              <Link to="/register" className="text-ozone underline">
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
              <Link to="/contact" className="text-ozone underline">
                contact page
              </Link>
              .
            </li>
          </ol>
        </section>

        <section aria-labelledby="faq" className="mt-12">
          <h2 id="faq" className="font-display text-2xl font-bold text-silver">
            Questions people ask
          </h2>
          <dl className="mt-3 space-y-5">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="font-display text-lg font-semibold text-silver">{f.q}</dt>
                <dd className="mt-1 text-base leading-relaxed text-silver/80">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="sources" className="mt-12">
          <h2 id="sources" className="font-display text-2xl font-bold text-silver">
            Sources and licences
          </h2>
          <p className="mt-3 text-base leading-relaxed text-silver/80">
            The code and its licence (AGPL-3.0) are public at{' '}
            <a href={REPO} className="text-ozone underline" rel="noopener">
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
