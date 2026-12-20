import { expect, test, type Page } from "@playwright/test";
import { signInToSeedWorkspace } from "./session";

// From src/lib/db/seed-db.json: a past event owned by the seed workspace
const EVENT = "seed-event-demo-day";

test.beforeEach(async ({ page, baseURL }) => {
  await signInToSeedWorkspace(page, baseURL);
});

/** [registered, checked in] from one row of the figures table */
async function rowFigures(page: Page, source: string) {
  const row = page.getByRole("row", { name: new RegExp(`^${source}`) });
  await expect(row).toBeVisible();
  const cells = await row.getByRole("cell").allTextContents();
  return [Number(cells[0]), Number(cells[1])];
}

test("turnout by source comes from the workspace's own attendees", async ({
  page,
}) => {
  await page.goto("/results");
  // The seed event has one attendee from email and one from a referral
  expect((await rowFigures(page, "Email"))[0]).toBeGreaterThanOrEqual(1);
  expect((await rowFigures(page, "Referral"))[0]).toBeGreaterThanOrEqual(1);
  const [unknownBefore, unknownInBefore] = await rowFigures(page, "Unknown");
  const [socialBefore] = await rowFigures(page, "Social media");

  // One attendee with no source, checked in; one from social media, not
  const add = async (data: Record<string, unknown>) => {
    const res = await page.request.post(`/api/events/${EVENT}/attendees`, {
      data,
    });
    expect(res.ok()).toBeTruthy();
    return (await res.json()).attendee.id as string;
  };
  const tag = Math.random().toString(36).slice(2, 7);
  const walkIn = await add({
    fullName: `No Source ${tag}`,
    email: `no-source-${tag}@example.com`,
  });
  await add({
    fullName: `From Social ${tag}`,
    email: `social-${tag}@example.com`,
    promoSourceCode: "SOCIAL_MEDIA",
  });
  const checkIn = await page.request.post(
    `/api/events/${EVENT}/attendees/${walkIn}/check-in`,
  );
  expect(checkIn.ok()).toBeTruthy();

  await page.reload();
  expect(await rowFigures(page, "Unknown")).toEqual([
    unknownBefore + 1,
    unknownInBefore + 1,
  ]);
  expect((await rowFigures(page, "Social media"))[0]).toBe(socialBefore + 1);
  await expect(page.getByText(/Across \d+ completed events?\./)).toBeVisible();
});

test("a failed load says so and can be retried", async ({ page }) => {
  let fail = true;
  await page.route("**/api/events/stats", async (route) => {
    if (fail) return route.fulfill({ status: 500, json: { error: "boom" } });
    return route.fallback();
  });
  await page.goto("/results");
  await expect(page.getByText(/couldn't load these figures/)).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);

  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("row", { name: /^Unknown/ })).toBeVisible();
});

test("a workspace with no completed events gets an empty state", async ({
  page,
}) => {
  await page.route("**/api/events/stats", (route) =>
    route.fulfill({ json: { stats: {} } }),
  );
  await page.goto("/results");
  await expect(page.getByText(/No registrations recorded yet/)).toBeVisible();
});
