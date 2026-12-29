import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  // e2e/preprod/* is a separate suite with its own config
  // (playwright.preprod.config.ts) -- real BACKUP backend, no mocking, run
  // deliberately via the Preprod Real-Backend E2E workflow, never as part
  // of this hermetic per-PR suite. e2e/contracts/* stays IN this suite: it
  // never touches a network, it's fast, and it's exactly the kind of test
  // that should gate every PR (see docs/TESTING_AND_RELEASE.md).
  testIgnore: ['**/preprod/**'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [
        ['html', { outputFolder: 'playwright-report', open: 'never' }],
        ['github'],
        ['json', { outputFile: 'playwright-report/report.json' }],
      ]
    : [['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Chromium-backed mobile device (not iPhone 13, which defaults to
      // WebKit) — keeps this to a single installed browser engine. Scoped to
      // the mocked feature specs only: smoke.spec.ts and a11y.spec.ts are
      // pre-existing, desktop-only-baselined gates (see a11y-baseline.json)
      // — running them at a new viewport would surface pre-existing,
      // site-wide issues (e.g. an icon-only Nav CTA) as false "regressions"
      // unrelated to this feature. Mobile coverage for those is a separate,
      // deliberate follow-up, not a side effect of this feature's tests.
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      testMatch: [
        'location-detail.spec.ts',
        'multi-photo-upload.spec.ts',
        'photo-followups.spec.ts',
        'report-release-r1m2.spec.ts',
        'report-trust.spec.ts',
        'unsupported-claims.spec.ts',
        'image-privacy.spec.ts',
        'verify-reject-workflow.spec.ts',
        'focus-trap.spec.ts',
        'mobile-bottom-tabs-a11y.spec.ts',
        'map-search-hit-area.spec.ts',
        'lazy-load-recovery.spec.ts',
        'walkthrough-empty-steps.spec.ts',
        'nav-menu-disclosure.spec.ts',
        'dashboard-location-links.spec.ts',
        'metro-slider.spec.ts',
        'operative-typography.spec.ts',
        'protocol-one-scanner.spec.ts',
        'portal-ops-geo-intelligence.spec.ts',
        'verification-queue-recheck-deeplink.spec.ts',
        'evidence-timeline.spec.ts',
        'field-missions.spec.ts',
        'intelligent-map.spec.ts',
        'ad-scanner.spec.ts',
        'scanner-image-nav.spec.ts',
        'ai-request-containment.spec.ts',
        'public-space-facility.spec.ts',
        'public-space-scanner.spec.ts',
        'public-space-discovery.spec.ts',
        'public-space-moderation.spec.ts',
        'founding-profile.spec.ts',
        'header-fit.spec.ts',
        'nav-menu-focus-and-targets.spec.ts',
        'seo-delivery.spec.ts',
        'submission-recovery.spec.ts',
        'retry-containment.spec.ts',
        'readability-floor.spec.ts',
        'readability-overlays.spec.ts',
      ],
    },
  ],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
