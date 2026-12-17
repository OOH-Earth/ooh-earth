import { Link } from 'react-router-dom';
import { DONATIONS_PAUSED_TEXT } from '@/lib/publicPresentation';

export default function DonationsPaused({ className = '' }) {
  return (
    <div className={`border border-slate2 bg-card p-4 md:p-6 ${className}`}>
      <p className="font-display text-sm leading-[1.5] text-silver">{DONATIONS_PAUSED_TEXT}</p>
      <p className="mt-3 font-mono text-[11px] leading-relaxed text-darkgray">
        <Link to="/contact" className="text-ozone underline underline-offset-4">
          Contact us
        </Link>{' '}
        or write to{' '}
        <a href="mailto:hello@ooh.earth" className="text-ozone underline underline-offset-4">
          hello@ooh.earth
        </a>
        .
      </p>
    </div>
  );
}
