import { Link } from 'react-router-dom';
import Nav from '@/components/ooh/Nav';
import { useSeo } from '@/lib/seoContext';

export default function Withdrawn() {
  useSeo({
    title: 'Page unavailable — OOH Earth',
    desc: 'This page is not currently available.',
    noindex: true,
  });
  const link = 'text-ozone underline underline-offset-4';
  return (
    <div className="min-h-screen bg-void">
      <Nav />
      <main className="page-top mx-auto max-w-xl px-5 pb-24">
        <h1 className="font-display text-3xl font-bold text-silver">This page is unavailable</h1>
        <p className="mt-4 font-display text-sm leading-[1.5] text-darkgray">
          We have taken this page down while we review it.
        </p>
        <p className="mt-6 flex flex-wrap gap-4 font-mono text-[12px]">
          <Link to="/about" className={link}>
            About OOH Earth
          </Link>
          <Link to="/map" className={link}>
            Open the map
          </Link>
          <Link to="/contact" className={link}>
            Contact us
          </Link>
        </p>
      </main>
    </div>
  );
}
