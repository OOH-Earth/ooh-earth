import { useEffect, lazy, Suspense } from 'react';
import Nav from '@/components/ooh/Nav';
import MetroSlider from '@/components/ooh/MetroSlider';
import Hero from '@/components/ooh/Hero';
import Reveal from '@/components/ooh/Reveal';
import GlobeSection from '@/components/ooh/GlobeSection';
import SiteFooter from '@/components/ooh/SiteFooter';
import HorizonProgress from '@/components/ooh/HorizonProgress';
import ViewfinderCursor from '@/components/ooh/ViewfinderCursor';
import { useWalkthrough } from '@/lib/walkthroughContext';
import { SHOW_CRYPTO_PROMOTION } from '@/lib/publicPresentation';
import FeatureFinder from '@/components/ooh/FeatureFinder';
import GuidedStart from '@/components/ooh/GuidedStart';
import { sandboxEnabled } from '@/lib/observations/config';

// Everything below is below-the-fold on first paint (rendered after Hero/
// MetroSlider/GlobeSection, the only above-the-fold sections). Lazy-loaded
// so every visitor's first load doesn't pay for ~25 widget sections'
// transitive bundle cost before Home can even paint -- Home was the one
// page in the app not already code-split (every other route already uses
// React.lazy, see KNOWN_ISSUES.md #15). `Reveal`'s whileInView animation
// only ever affected opacity/position, never deferred loading -- this adds
// real code-splitting on top of it, not a duplicate of what it already did.
const MetroKit = lazy(() => import('@/components/ooh/MetroKit'));
const Mandate = lazy(() => import('@/components/ooh/Mandate'));
const SpotIdentifyTag = lazy(() => import('@/components/ooh/SpotIdentifyTag'));
const CampaignAtlas = lazy(() => import('@/components/ooh/CampaignAtlas'));
const OffenseCategories = lazy(() => import('@/components/ooh/OffenseCategories'));
const CityGrid = lazy(() => import('@/components/ooh/CityGrid'));
const CityPulse = lazy(() => import('@/components/ooh/CityPulse'));
const NomadPulse = lazy(() => import('@/components/ooh/NomadPulse'));
const MiniMapStack = lazy(() => import('@/components/ooh/MiniMapStack'));
const AirCommons = lazy(() => import('@/components/ooh/AirCommons'));
const CarbonCounter = lazy(() => import('@/components/ooh/CarbonCounter'));
const OffenderRegistry = lazy(() => import('@/components/ooh/OffenderRegistry'));
const AdSpendDamage = lazy(() => import('@/components/ooh/AdSpendDamage'));
const OperativeNetwork = lazy(() => import('@/components/ooh/OperativeNetwork'));
const FieldWorkflow = lazy(() => import('@/components/ooh/FieldWorkflow'));
const FieldIdGenerator = lazy(() => import('@/components/ooh/FieldIdGenerator'));
const Leaderboard = lazy(() => import('@/components/ooh/Leaderboard'));
const GamificationWidget = lazy(() => import('@/components/ooh/gamification/GamificationWidget'));
const Manifesto = lazy(() => import('@/components/ooh/Manifesto'));
const OnChain = lazy(() => import('@/components/ooh/OnChain'));
const SkyIntel = lazy(() => import('@/components/ooh/SkyIntel'));
const DonationMomentum = lazy(() => import('@/components/ooh/DonationMomentum'));
const ImpactLedger = lazy(() => import('@/components/ooh/ImpactLedger'));
const LiveActivityFeed = lazy(() => import('@/components/ooh/LiveActivityFeed'));

// Guided start: every step points at a control that exists on Home. Sign-in is explained as what it
// is (needed to submit, not to browse); the sandbox step appears only in a flagged build.
export function buildHomeTour(sandbox = sandboxEnabled()) {
  return [
    {
      target: '[data-tour="finder"]',
      title: 'Start with a task',
      body: 'Type what you want to do (map, scanner, report) and jump straight to it. Nothing you type is sent anywhere.',
    },
    {
      target: '[data-tour="globe"]',
      title: 'Explore the map',
      body: 'The globe shows logged advertising spots. Open the Field Atlas for filters, or Adbusting for the campaign map. Both are open to anyone.',
    },
    {
      target: '[data-tour="menu"]',
      title: 'Scanner and campaigns',
      body: 'The menu lists every tool. The Ad Scanner photographs an advertisement; you review what it suggests, and submissions go to moderators before they are public.',
    },
    ...(sandbox
      ? [
          {
            target: '[data-tour="menu"]',
            title: 'Wildlife and Pollution (simulated preview)',
            body: 'These two are a staging preview. AI, saving and moderation are simulated: nothing is sent or saved on a server, and entries disappear on reload.',
          },
        ]
      : []),
    {
      target: '[data-tour="account"]',
      title: 'When you need an account',
      body: 'Browsing is open without one. You sign in to file reports or keep a profile. Creating an account is optional.',
      cta: { to: '/login', label: 'Sign in or create an account' },
    },
  ];
}

export default function Home() {
  const { registerSteps } = useWalkthrough();
  useEffect(() => {
    registerSteps(buildHomeTour());
  }, [registerSteps]);

  return (
    <div className="relative bg-void">
      <ViewfinderCursor />
      <HorizonProgress />
      <Nav />

      <main>
        <Hero />
        <FeatureFinder />
        <GuidedStart />
        <MetroSlider />
        <GlobeSection />
        <Suspense fallback={null}>
          <Reveal>
            <MetroKit />
          </Reveal>
          <Reveal>
            <Mandate />
          </Reveal>
          <SpotIdentifyTag />
          <Reveal>
            <CampaignAtlas />
          </Reveal>
          <OffenseCategories />
          <Reveal>
            <CityGrid />
          </Reveal>
          <Reveal>
            <CityPulse />
          </Reveal>
          <Reveal>
            <NomadPulse />
          </Reveal>
          <Reveal>
            <MiniMapStack />
          </Reveal>
          <Reveal>
            <AirCommons />
          </Reveal>
          <Reveal>
            <CarbonCounter />
          </Reveal>
          <Reveal>
            <OffenderRegistry />
          </Reveal>
          <Reveal>
            <AdSpendDamage />
          </Reveal>
          <Reveal>
            <OperativeNetwork />
          </Reveal>
          <FieldWorkflow />
          <Reveal>
            <FieldIdGenerator />
          </Reveal>
          <Reveal>
            <Leaderboard />
          </Reveal>
          <Reveal>
            <GamificationWidget />
          </Reveal>
          <Reveal>
            <Manifesto />
          </Reveal>
          {SHOW_CRYPTO_PROMOTION && (
            <Reveal>
              <OnChain />
            </Reveal>
          )}
          <Reveal>
            <SkyIntel />
          </Reveal>
          <Reveal>
            <DonationMomentum />
          </Reveal>
          <Reveal>
            <ImpactLedger />
          </Reveal>
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <LiveActivityFeed />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
