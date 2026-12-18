import { expect, test } from "@playwright/test";

// From src/lib/db/seed-db.json: a past event owned by the seed workspace
const ORG = "seed-org-acme";
const EVENT = "seed-event-demo-day";
const analysisUrl = `**/api/events/${EVENT}/analysis*`;

// The AI service is stubbed: these tests cover the button and its states,
// not the model (see src/lib/__tests__/event-analysis.test.ts for that)
const ANALYSIS = {
  model: "test-model",
  generatedAt: "2026-12-17T09:30:00.000Z",
  metrics: {
    event: { name: "Demo Day", type: "Demo day", date: "2026-12-05" },
    size: {
      registrations: 40,
      checkIns: 30,
      attendanceRatePercent: 75,
      expectedAttendance: 50,
      checkInsVsExpected: { difference: 20, direction: "below" },
      targetAttendance: null,
    },
    demographics: {
      byRole: [
        { label: "Founders", registered: 25, checkedIn: 20, expected: 30 },
      ],
      byCity: [{ label: "Lagos", registered: 18, checkedIn: 15 }],
    },
    revenue: null,
  },
  sections: {
    summary: "Stubbed summary of the event.",
    size: "Stubbed size section.",
    demographics: "Stubbed demographics section.",
    revenue: null,
  },
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript((org) => {
    localStorage.setItem("currentDeviceUniqueId", org);
  }, ORG);
});

test.describe("analyzing a completed event from the Past tab", () => {
  test("loading state, then the result, which can be folded away", async ({
    page,
  }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(analysisUrl, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await held;
      await route.fulfill({ json: { analysis: ANALYSIS } });
    });

    await page.goto("/events?tab=past");
    const item = page.getByRole("listitem").filter({ hasText: "Demo Day" });
    await item.getByRole("button", { name: "Analyze event" }).click();

    await expect(item.getByRole("status")).toContainText("Analyzing your event");
    await expect(item.getByRole("button", { name: "Analyzing…" })).toBeDisabled();

    release();
    await expect(item.getByText("Stubbed summary of the event.")).toBeVisible();
    await expect(item.getByText("75% of registered")).toBeVisible();
    await expect(item.getByText("Stubbed demographics section.")).toBeVisible();
    await expect(item.getByText(/free event/)).toBeVisible();
    await expect(item.getByText(/Saved with this event/)).toBeVisible();
    await expect(item.getByRole("button", { name: "Re-analyze" })).toBeEnabled();

    await item.getByRole("button", { name: "Hide analysis" }).click();
    await expect(item.getByText("Stubbed summary of the event.")).toBeHidden();
  });

  test("a failure shows the server's message and can be retried", async ({
    page,
  }) => {
    let calls = 0;
    await page.route(analysisUrl, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      calls += 1;
      if (calls === 1)
        return route.fulfill({
          status: 502,
          json: { error: "The AI service could not be reached." },
        });
      await route.fulfill({ json: { analysis: ANALYSIS } });
    });

    await page.goto("/events?tab=past");
    const item = page.getByRole("listitem").filter({ hasText: "Demo Day" });
    await item.getByRole("button", { name: "Analyze event" }).click();

    await expect(item.getByRole("alert")).toContainText(
      "The AI service could not be reached.",
    );
    await item.getByRole("button", { name: "Try again" }).click();
    await expect(item.getByText("Stubbed summary of the event.")).toBeVisible();
    await expect(item.getByRole("alert")).toHaveCount(0);
  });

  test("a saved analysis is offered again after a reload", async ({ page }) => {
    await page.route(analysisUrl, (route) =>
      route.fulfill({ json: { analysis: ANALYSIS } }),
    );

    await page.goto("/events?tab=past");
    const item = page.getByRole("listitem").filter({ hasText: "Demo Day" });
    await expect(item.getByRole("button", { name: "Re-analyze" })).toBeVisible();
    await expect(item.getByText("Stubbed summary of the event.")).toBeHidden();
    await item.getByRole("button", { name: "View analysis" }).click();
    await expect(item.getByText("Stubbed summary of the event.")).toBeVisible();
  });
});
