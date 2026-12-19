import { expect, test } from "@playwright/test";
import { signInToSeedWorkspace } from "./session";

// From src/lib/db/seed-db.json: owned by the seed workspace, seed-org-acme
const EVENT = "seed-event-demo-day";

const workspacePages = [
  "/events",
  "/events?mode=guest",
  "/events/new",
  `/events/${EVENT}`,
  `/events/${EVENT}/attendees/new`,
  "/results",
];

test.describe("a visitor who is neither signed in nor a guest", () => {
  for (const path of workspacePages) {
    test(`${path} sends them to the guest form`, async ({ page }) => {
      // Guest details left in the browser are not a session
      await page.addInitScript(() => {
        localStorage.setItem(
          "guestOrganizer",
          JSON.stringify({ organization: "Nope", dataset: "sample" }),
        );
        localStorage.setItem("currentDeviceUniqueId", "seed-org-acme");
      });
      await page.goto(path);
      await expect(page).toHaveURL(/\/#guest-access$/);
      await expect(page.getByText("Instant Guest Access")).toBeVisible();
    });
  }

  test("the API refuses them, whatever workspace id they send", async ({
    request,
  }) => {
    for (const url of [
      "/api/events",
      "/api/events?orgId=seed-org-acme&isPub=true",
      "/api/events/stats?orgId=seed-org-acme",
      `/api/events/${EVENT}?orgId=seed-org-acme`,
      `/api/events/${EVENT}/attendees?orgId=seed-org-acme`,
      `/api/events/${EVENT}/analysis?orgId=seed-org-acme`,
    ]) {
      const response = await request.get(url);
      expect(response.status(), url).toBe(401);
    }

    const created = await request.post("/api/events", {
      data: { name: "Sneaky", organizationId: "seed-org-acme" },
    });
    expect(created.status()).toBe(401);
  });
});

test.describe("continuing as a guest", () => {
  test("opens an empty workspace that cannot reach another workspace's data", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Organization Name").fill("Kora Labs");
    await page.getByRole("combobox", { name: "Your Role" }).click();
    await page.getByRole("option", { name: "Organizer" }).click();
    await page.getByText("Start with empty workspace").click();
    await page.getByRole("button", { name: "CONTINUE AS GUEST" }).click();

    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole("heading", { name: "Events" })).toBeVisible();
    await expect(page.getByText("Kora Labs")).toBeVisible();
    await expect(page.getByText("No upcoming events.")).toBeVisible();

    // The guest's session is theirs alone: naming the seed workspace in the
    // request gets nothing of its private data
    const attendees = await page.request.get(
      `/api/events/${EVENT}/attendees?orgId=seed-org-acme`,
    );
    expect(attendees.status()).toBe(404);
    const stats = await page.request.get("/api/events/stats?orgId=seed-org-acme");
    expect((await stats.json()).stats).toEqual({});
  });
});

test("a workspace with a session gets in", async ({ page, baseURL }) => {
  await signInToSeedWorkspace(page, baseURL);
  await page.goto("/events");
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole("heading", { name: "Events" })).toBeVisible();
  await expect(page.getByText("Acme Startup Collective")).toBeVisible();
});

test("a session cookie the server does not recognise is turned away too", async ({
  page,
  baseURL,
}) => {
  await page.context().addCookies([
    { name: "event_planner_session", value: "made-up", url: baseURL! },
  ]);
  await page.goto("/events");
  await expect(page).toHaveURL(/\/#guest-access$/);

  const response = await page.request.get("/api/events");
  expect(response.status()).toBe(401);
});
