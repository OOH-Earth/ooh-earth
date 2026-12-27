import { Link } from 'react-router-dom';
import BrandMark from '@/components/ooh/BrandMark';
import { useSeo } from '@/lib/seoContext';

// Catch-all for unknown routes. The host serves the app shell with HTTP 200 for any path, so
// noindex is how search engines are told this is not a real page.
export default function PageNotFound() {
  useSeo({
    title: 'Page not found — OOH Earth',
    desc: 'There is no page at this address.',
    noindex: true,
  });

  return (
    <main className="grid-bg flex min-h-screen items-center justify-center bg-void px-6 py-16 text-silver">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center">
          <BrandMark className="h-20 w-20" />
        </div>
        <h1 className="font-display text-4xl font-black tracking-[-0.02em] text-silver">
          Page not found
        </h1>
        <p className="mt-4 font-display text-base leading-relaxed text-darkgray">
          There is no page at this address. The link may be wrong, or the page may have moved.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/map"
            className="inline-flex min-h-[44px] items-center border-2 border-ozone bg-ozone px-4 font-mono text-[12px] font-bold uppercase tracking-[0.2em] text-void transition-colors hover:border-flare hover:bg-flare"
          >
            Open the map
          </Link>
          <Link
            to="/about"
            className="inline-flex min-h-[44px] items-center border border-slate2 px-4 font-mono text-[12px] font-bold uppercase tracking-[0.2em] text-silver transition-colors hover:border-ozone hover:text-ozone"
          >
            About OOH Earth
          </Link>
        </div>
        <Link
          to="/"
          className="mt-4 inline-flex min-h-[44px] items-center font-mono text-[12px] uppercase tracking-[0.2em] text-silver underline underline-offset-4 hover:text-ozone"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
