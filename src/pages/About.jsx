import { Link } from 'react-router-dom';
import { Image } from '@/components/ui/image';
import { ArrowUpRight, HandHeart } from 'lucide-react';
import Nav from '@/components/ooh/Nav';
import SiteFooter from '@/components/ooh/SiteFooter';
import HorizonProgress from '@/components/ooh/HorizonProgress';
import ViewfinderCursor from '@/components/ooh/ViewfinderCursor';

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
        <section className="relative flex min-h-[78vh] items-end overflow-hidden">
          <img
            src="https://base44.app/api/apps/6a62213cff3ccbca88c04ff5/files/mp/public/6a62213cff3ccbca88c04ff5/5400756b4_517shots_so.jpeg"
            alt="OOH field intervention"
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-void via-void/60 to-transparent" />
          <div className="relative px-5 pb-16 md:px-8 md:pb-24 md:max-lg:pt-44">
            <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-ozone">
              // About
            </span>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.04] tracking-[-0.02em] text-silver md:text-6xl">
              A call to reclaim our streets and our skies, our senses and our minds.
            </h1>
            <p className="mt-5 max-w-xl font-display text-sm font-normal leading-[1.4] text-darkgray md:text-base">
              OOH Earth documents Out-of-Home (OOH) advertising and supports community-led
              adbusting, research, photography, and creative remixes. A photograph is a record of
              what was seen, not proof of ownership, permission, legality, reach, or environmental
              impact.
            </p>
          </div>
        </section>

        {/* Manifesto */}
        <section id="manifesto" className="border-t border-slate2/40 bg-void">
          <div className="px-5 py-16 md:px-8 md:py-24">
            <div className="mx-auto max-w-3xl">
              <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-ozone">
                // Section 01 — Manifesto for world revolution
              </span>
              <div className="mt-6 space-y-5 font-display text-lg font-normal leading-[1.5] text-silver/85 md:text-xl md:leading-[1.45]">
                <p>
                  In every corner of our cities, corporate advertising has come to dominate. It
                  commands our streets, our skylines, our public spaces. Billboards, bus stops,
                  digital screens — they scream at us, feeding us a constant stream of messages we
                  never asked for, promising products we don't need, and dictating desires that
                  aren't our own.
                </p>
                <p>
                  But public space should belong to the public. It should reflect the diversity,
                  creativity, and collective values of the people who live there — not the profit
                  motives of corporations. Our streets deserve better than to be tools for corporate
                  gain. And so do we.
                </p>
                <p className="font-bold text-silver">
                  OOH Earth is a call to reclaim — our streets and our skies, our senses and our
                  minds. We will not passively accept the corporate vision forced upon us. Together,
                  we will rewrite the rules, creating cities that honor the people who inhabit them
                  — not the corporations who seek to monetize them.
                </p>
                <p>
                  It's time for a new vision of public space: one free from corporate interests, and
                  full of the people's voices.
                </p>
                <p className="font-bold text-ozone">Join us. Stand with us. Build with us.</p>
              </div>
              <div className="mt-8 border-t border-slate2/40 pt-6">
                <p className="font-display text-base font-bold tracking-[-0.01em] text-silver">
                  OOH Earth
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-dim">
                  For Cities That Belong to People
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Evidence boundary */}
        <section className="border-t border-slate2/40 bg-card">
          <div className="px-5 py-16 md:px-8 md:py-20">
            <div className="mx-auto max-w-3xl">
              <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-ozone">
                // Evidence boundary
              </span>
              <h2 className="mt-3 font-display text-4xl font-bold leading-[1.05] text-silver md:text-6xl">
                Document first. Interpret carefully.
              </h2>
              <p className="mt-4 font-display text-base leading-[1.5] text-darkgray md:text-lg">
                The atlas separates factual, dated documentation from community advocacy, creative
                adbusting, artistic parody, and research. Commercial research can help investigate a
                question, but its claims remain limited to the evidence collected and cited.
              </p>
            </div>
          </div>
        </section>

        {/* Gallery */}
        <section className="border-t border-slate2/40 bg-void">
          <div className="px-5 py-16 md:px-8 md:py-24">
            <div className="flex items-end justify-between border-b border-slate2/40 pb-6">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-ozone">
                  // Section 02 — Field evidence
                </span>
                <h2 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-silver md:text-6xl">
                  The record
                </h2>
              </div>
              <Link
                to="/map"
                className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-silver/60 hover:text-ozone sm:flex"
              >
                Open map <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-px border border-slate2/40 bg-slate2/40 sm:grid-cols-3 lg:grid-cols-4">
              {GALLERY.map((src, i) => (
                <div key={i} className="aspect-square overflow-hidden bg-void">
                  <Image
                    src={src}
                    alt={`OOH field intervention ${i + 1}`}
                    className="h-full w-full object-cover transition-opacity hover:opacity-80"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Join / Fund */}
        <section className="border-t border-slate2/40 bg-void">
          <div className="px-5 py-16 md:px-8 md:py-24">
            <div className="mx-auto max-w-3xl">
              <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-ozone">
                // Section 03 — Join the movement
              </span>
              <h2 className="mt-3 font-display text-5xl font-bold leading-[1.04] tracking-[-0.02em] text-silver md:text-7xl">
                Fund the
                <br />
                resistance
              </h2>
              <p className="mt-4 max-w-md font-display text-sm font-normal leading-[1.4] text-darkgray">
                By funding OOH Earth, you support an open platform for documenting outdoor
                advertising, community research, and creative resistance. See the current campaign
                page for the live goal, confirmed contribution total, and available ways to
                contribute.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="https://donorbox.org/ooh"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 bg-ozone px-6 py-4 font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-void transition-colors hover:bg-flare"
                >
                  <HandHeart className="h-4 w-4" /> Donate
                </a>
                <Link
                  to="/support"
                  className="inline-flex items-center gap-2 border border-slate2 px-6 py-4 font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-darkgray transition-colors hover:border-ozone hover:text-ozone"
                >
                  See plans <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
