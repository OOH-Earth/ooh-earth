import { Link } from 'react-router-dom';
import { Image } from '@/components/ui/image';
import { ArrowUpRight, HandHeart } from 'lucide-react';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';
import HorizonProgress from '@/components/ooh/HorizonProgress';
import ViewfinderCursor from '@/components/ooh/ViewfinderCursor';

// Page-local readability (no global typography change): larger, higher-contrast
// body text, ~68 character measure, clear paragraph spacing.
const BODY = 'max-w-[68ch] text-[17px] leading-[1.75] text-silver/90';
const H2 = 'font-display text-2xl font-bold leading-snug text-silver md:text-3xl';
const LABEL = 'font-mono text-[11px] uppercase tracking-[0.25em] text-ozone';
const LINK =
  'text-ozone underline underline-offset-2 hover:text-flare focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone';
const REPO = 'https://github.com/OOH-Earth/ooh-earth';

const GALLERY = [
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/7b8f28175_AdidasBillboard30-768x512.jpg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/2a4a1514d_signal-2024-02-05-222059_002-768x576.jpeg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/120b92a1b_IMG_2919-768x576.jpg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/7815fc89e_IMG_2899-3-768x576.jpg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/ef2dd00dc_IMG_2939-768x1024.jpg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/e7485b83e_IMG_1557-768x576.jpg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/e83095747_IMG_1555-2-768x1024.jpg',
  'https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/d7d30236e_IMG_0709-768x576.jpg',
];

export default function About() {
  return (
    <div className="relative bg-void">
      <ViewfinderCursor />
      <HorizonProgress />
      <Nav />

      <main>
        {/* Hero */}
        <section className="relative flex min-h-[56vh] items-end overflow-hidden">
          <img
            src="https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/5400756b4_517shots_so.jpeg"
            alt="A street-level photograph of an outdoor advertising display"
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-void via-void/70 to-void/20" />
          <div className="relative px-5 pb-12 pt-40 md:px-8 md:pb-16">
            <span className={LABEL}>// About</span>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.08] tracking-[-0.02em] text-silver md:text-6xl">
              Documenting public space, together.
            </h1>
          </div>
        </section>

        <div className="mx-auto max-w-3xl px-5 pb-8 md:px-8">
          <section aria-labelledby="what" className="pt-12">
            <h2 id="what" className={H2}>
              What OOH Earth is
            </h2>
            <p className={`mt-4 ${BODY}`}>
              OOH Earth is an early, open-source project for community documentation of advertising,
              street art and other uses of shared spaces. We believe people should be able to see,
              record and discuss what appears in the places they share, and that creative freedom
              and community participation are part of a healthy public realm.
            </p>
            <p className={`mt-4 ${BODY}`}>
              It is in beta. For the longer introduction, see{' '}
              <Link to="/what-is-ooh-earth" className={LINK}>
                What is OOH Earth?
              </Link>
              .
            </p>
          </section>

          <section aria-labelledby="today" className="pt-12">
            <h2 id="today" className={H2}>
              What you can do today
            </h2>
            <ul className={`mt-4 list-disc space-y-2 pl-6 ${BODY}`}>
              <li>
                Browse the{' '}
                <Link to="/map" className={LINK}>
                  public map
                </Link>{' '}
                of documented records that have been reviewed.
              </li>
              <li>
                Add a record from the{' '}
                <Link to="/report" className={LINK}>
                  report page
                </Link>
                : a located photograph with optional notes. New records are visible only to their
                creator until reviewed.
              </li>
              <li>
                Explore the{' '}
                <Link to="/adbusting" className={LINK}>
                  adbusting portal
                </Link>
                , a map and list of documented advertising records with a link to file a report.
              </li>
              <li>
                Read and reuse the work: the code is{' '}
                <a
                  href={REPO}
                  className={`${LINK} [overflow-wrap:anywhere]`}
                  rel="noopener noreferrer"
                >
                  open source (AGPL-3.0)
                </a>
                , and site content is shared under CC BY-SA 4.0.
              </li>
            </ul>
          </section>

          <section aria-labelledby="care" className="pt-12">
            <h2 id="care" className={H2}>
              Document first. Interpret carefully.
            </h2>
            <p className={`mt-4 ${BODY}`}>
              A photograph is a dated record of what was seen. It is not proof of who owns a
              display, whether it has permission, or how many people see it. Please respect people’s
              privacy: avoid faces, vehicle registrations and private property, and do not put
              yourself or others at risk to take a picture. This page is not legal advice.
            </p>
          </section>

          <section aria-labelledby="direction" className="pt-12">
            <h2 id="direction" className={H2}>
              Where we want to go
            </h2>
            <p className={`mt-4 ${BODY}`}>
              <span className="mr-2 inline-block border border-ozone px-2 py-0.5 align-middle font-mono text-[11px] uppercase tracking-[0.2em] text-ozone">
                Exploratory
              </span>
              We want to explore how community knowledge and community-controlled art spaces could
              shape public space, and what tools could help people understand local rules about it.
              These are ideas we are exploring, not features that exist today, and we make no
              promise about when or whether they will.
            </p>
          </section>

          <section aria-labelledby="join" className="pt-12">
            <h2 id="join" className={H2}>
              How to take part
            </h2>
            <ol className={`mt-4 list-decimal space-y-2 pl-6 ${BODY}`}>
              <li>
                Look at the{' '}
                <Link to="/map" className={LINK}>
                  map
                </Link>{' '}
                for what has been added near you.
              </li>
              <li>
                <Link to="/report" className={LINK}>
                  Add a record
                </Link>{' '}
                of something you have seen.
              </li>
              <li>
                <Link to="/register" className={LINK}>
                  Create an account
                </Link>{' '}
                to keep track of your records.
              </li>
              <li>
                Try the{' '}
                <Link to="/crew" className={LINK}>
                  crew emblem
                </Link>
                , a small creative experience saved on your device.
              </li>
              <li>
                Send questions, corrections or ideas through the{' '}
                <Link to="/contact" className={LINK}>
                  contact page
                </Link>
                .
              </li>
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/report"
                className="inline-flex items-center gap-2 bg-ozone px-6 py-4 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-void transition-colors hover:bg-flare focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-silver"
              >
                Add a record <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                to="/map"
                className="inline-flex items-center gap-2 border border-slate2 px-6 py-4 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-silver transition-colors hover:border-ozone hover:text-ozone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone"
              >
                Open the map <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </section>

          <section aria-labelledby="support" className="pt-12">
            <h2 id="support" className={H2}>
              Support the project
            </h2>
            <p className={`mt-4 ${BODY}`}>
              OOH Earth is community-funded. The{' '}
              <Link to="/campaign" className={LINK}>
                campaign page
              </Link>{' '}
              shows the current goal and confirmed contributions, and{' '}
              <Link to="/support" className={LINK}>
                support
              </Link>{' '}
              lists other ways to help.
            </p>
            <div className="mt-6">
              <a
                href="https://donorbox.org/ooh"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 border border-slate2 px-5 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-silver transition-colors hover:border-ozone hover:text-ozone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozone"
              >
                <HandHeart className="h-4 w-4" /> Donate
              </a>
            </div>
          </section>
        </div>

        {/* Gallery */}
        <section className="mt-12 border-t border-slate2/40 bg-void">
          <div className="px-5 py-12 md:px-8">
            <h2 className={H2}>From the field</h2>
            <div className="mt-6 grid grid-cols-2 gap-px border border-slate2/40 bg-slate2/40 sm:grid-cols-3 lg:grid-cols-4">
              {GALLERY.map((src, i) => (
                <div key={i} className="aspect-square overflow-hidden bg-void">
                  <Image
                    src={src}
                    alt={`Field photograph ${i + 1} of outdoor advertising or street art`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
