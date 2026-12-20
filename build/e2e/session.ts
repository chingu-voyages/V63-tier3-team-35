import type { Page } from "@playwright/test";

/**
 * Signs the browser in to the seed workspace (seed-org-acme) by setting the
 * session cookie that seed-db.json holds a hash of. Test-only: lib/db/seed.ts
 * must never copy sessions into a real database.
 */
const SESSION_COOKIE = "event_planner_session";
const SEED_ORG_TOKEN = "e2e-seed-org-acme-session";

export async function signInToSeedWorkspace(page: Page, baseURL?: string) {
  await page.context().addCookies([
    {
      name: SESSION_COOKIE,
      value: SEED_ORG_TOKEN,
      url: baseURL ?? "http://localhost:3100",
    },
  ]);
}
