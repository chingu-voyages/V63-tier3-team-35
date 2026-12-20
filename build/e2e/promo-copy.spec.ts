import { expect, test, type Page } from "@playwright/test";
import { signInToSeedWorkspace } from "./session";

// The AI service is stubbed: these tests cover the brief, the draft and its
// states, not the model (see src/lib/__tests__/promo-copy.test.ts for that).
// Everything else, including asking for a missing link and the brief's
// validation, runs against the real routes.

const LINK = "https://example.com/register/spring-showcase";
const LOCATION = "Acme HQ, London";

const BODY = `You're invited to the Spring Showcase on Sat, 10 Apr 2100 at 18:00–20:00 (UTC) at ${LOCATION}.\n\nReserve your seat today: ${LINK}`;

const draft = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  eventId: "stubbed",
  parentDraftId: null,
  targetAudience: "Early-stage founders",
  purpose: "Fill the room",
  tone: "friendly",
  callToAction: "Reserve your seat today",
  revisionRequest: null,
  emailSubject: "You're invited: Spring Showcase",
  emailBody: BODY,
  socialCaption: `Spring Showcase, Sat, 10 Apr 2100, 18:00, ${LOCATION}. ${LINK}`,
  editedByUser: false,
  createdAt: "2026-12-19T09:30:00.000Z",
  ...overrides,
});

/** A far-future event in the seed workspace, so it is always upcoming */
async function createEvent(page: Page, registrationUrl: string | null) {
  const res = await page.request.post("/api/events", {
    data: {
      name: `Spring Showcase ${Math.random().toString(36).slice(2, 7)}`,
      date: "2100-04-10",
      startTime: "18:00",
      endTime: "20:00",
      timezone: "UTC",
      location: LOCATION,
      description: "Founders show what they have built.",
      expectedAttendance: 40,
      isPublic: false,
      registrationUrl,
    },
  });
  expect(res.ok()).toBeTruthy();
  const { eventId } = await res.json();
  return eventId as string;
}

async function fillBrief(page: Page) {
  await page.getByLabel("Target audience").fill("Early-stage founders");
  await page.getByLabel("Event purpose").fill("Fill the room");
  await page.getByLabel("Call to action").fill("Reserve your seat today");
}

test.beforeEach(async ({ page, baseURL }) => {
  await signInToSeedWorkspace(page, baseURL);
});

test.describe("promotional copy", () => {
  test("asks for a missing registration link before anything is written", async ({
    page,
  }) => {
    const id = await createEvent(page, null);
    await page.goto(`/events/${id}`);

    const section = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Promotional copy" }) });
    await expect(section.getByText(/needs one more detail first/)).toBeVisible();
    await expect(section.getByLabel("Target audience")).toHaveCount(0);

    await section.getByLabel("Registration link").fill("not a link");
    await section.getByRole("button", { name: "Save link" }).click();
    await expect(section.getByText(/Enter a full link/)).toBeVisible();

    await section.getByLabel("Registration link").fill(LINK);
    await section.getByRole("button", { name: "Save link" }).click();

    // The link is saved with the event, and the brief is now offered
    await expect(section.getByLabel("Target audience")).toBeVisible();
    await expect(page.getByRole("link", { name: LINK })).toBeVisible();
  });

  test("an empty brief is refused field by field", async ({ page }) => {
    const id = await createEvent(page, LINK);
    await page.goto(`/events/${id}`);

    await page.getByRole("button", { name: "Generate copy" }).click();
    await expect(page.getByText("Say who this event is for.")).toBeVisible();
    await expect(page.getByText("Say what the event is for.")).toBeVisible();
    await expect(
      page.getByText("Say what you want readers to do."),
    ).toBeVisible();
  });

  test("generate, edit by hand, then ask for a change", async ({ page }) => {
    const id = await createEvent(page, LINK);
    const sent: Record<string, unknown>[] = [];
    await page.route(`**/api/events/${id}/promo`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const body = route.request().postDataJSON();
      sent.push(body);
      await route.fulfill({
        status: 201,
        json: {
          draft: body.parentDraftId
            ? draft("draft-2", {
                parentDraftId: "draft-1",
                revisionRequest: body.revisionRequest,
                emailSubject: "Spring Showcase: join us",
              })
            : draft("draft-1"),
        },
      });
    });
    await page.route(`**/api/events/${id}/promo/draft-1`, async (route) => {
      const body = route.request().postDataJSON();
      await route.fulfill({
        json: { draft: draft("draft-1", { ...body, editedByUser: true }) },
      });
    });

    await page.goto(`/events/${id}`);
    await fillBrief(page);
    await page.getByRole("button", { name: "Generate copy" }).click();

    // The brief is what was sent
    await expect(page.getByRole("textbox", { name: "Email subject" })).toHaveValue(
      "You're invited: Spring Showcase",
    );
    expect(sent[0]).toMatchObject({
      targetAudience: "Early-stage founders",
      purpose: "Fill the room",
      tone: "friendly",
      callToAction: "Reserve your seat today",
    });
    await expect(page.getByRole("textbox", { name: "Email body" })).toHaveValue(BODY);
    await expect(page.getByRole("textbox", { name: "Social media caption" })).toHaveValue(
      new RegExp(LINK),
    );
    await expect(page.getByText("Version 1 of 1")).toBeVisible();
    await expect(page.getByText("Check the details.")).toHaveCount(0);

    // Editing a confirmed detail out of the email is pointed out
    await page
      .getByRole("textbox", { name: "Email body" })
      .fill(BODY.replace(LOCATION, "our office"));
    await expect(
      page.getByText(`The email doesn't state the event's location (${LOCATION}).`),
    ).toBeVisible();
    await expect(page.getByText("You have unsaved edits.")).toBeVisible();
    await page.getByRole("button", { name: "Save edits" }).click();
    await expect(page.getByText("Edits saved.")).toBeVisible();

    // Asking for a change makes a new version and keeps the old one
    await page.getByRole("button", { name: "Make it shorter" }).click();
    await expect(page.getByText("Version 2 of 2")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Email subject" })).toHaveValue(
      "Spring Showcase: join us",
    );
    expect(sent[1]).toEqual({
      parentDraftId: "draft-1",
      revisionRequest: "Make it shorter",
    });

    await page.getByRole("button", { name: "Older" }).click();
    await expect(page.getByText("Version 1 of 2")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Email body" })).toHaveValue(/our office/);
  });

  test("a failed generation says so and keeps the brief", async ({ page }) => {
    const id = await createEvent(page, LINK);
    await page.route(`**/api/events/${id}/promo`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await route.fulfill({
        status: 429,
        json: {
          error:
            "The AI service is busy or has reached its daily limit. Try again later.",
        },
      });
    });

    await page.goto(`/events/${id}`);
    await fillBrief(page);
    await page.getByRole("button", { name: "Generate copy" }).click();

    await expect(page.getByText(/AI service is busy/)).toBeVisible();
    await expect(page.getByLabel("Target audience")).toHaveValue(
      "Early-stage founders",
    );
  });

  test("is not offered once the event is over", async ({ page }) => {
    // From src/lib/db/seed-db.json: a past event owned by the seed workspace
    await page.goto("/events/seed-event-demo-day");
    await expect(page.getByRole("heading", { name: "Attendees" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Promotional copy" }),
    ).toHaveCount(0);
  });
});
