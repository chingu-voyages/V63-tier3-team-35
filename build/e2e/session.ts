import type { Page } from "@playwright/test";

/**
 * Signs the browser in to the seed workspace (seed-org-acme).
 *
 * The app takes its workspace from a session cookie, checked on the server
 * (lib/workspace.ts). seed-db.json carries one session for the seed
 * workspace, stored as the SHA-256 of the token below, so setting the cookie
 * is all it takes. That session exists only in the in-memory dataset these
 * tests run against: lib/db/seed.ts does not copy sessions into a real
 * database, and it must stay that way.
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
