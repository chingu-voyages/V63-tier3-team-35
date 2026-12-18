import { expect, test, type Page } from "@playwright/test";

// From src/lib/db/seed-db.json
const ORG = "seed-org-acme";
const EVENT = "seed-event-demo-day";
const eventUrl = `/events/${EVENT}`;
const newAttendeeUrl = `${eventUrl}/attendees/new`;

// The app reads its workspace id from localStorage (lib/auth/ui.ts), so
// setting it before the page loads makes the browser the seed workspace
test.beforeEach(async ({ page }) => {
  await page.addInitScript((org) => {
    localStorage.setItem("currentDeviceUniqueId", org);
  }, ORG);
});

const unique = (name: string) =>
  `${name} ${Math.random().toString(36).slice(2, 7)}`;

const submit = (page: Page) =>
  page.getByRole("button", { name: "Add attendee" });

/** Opens the form and waits until the workspace id has loaded */
async function openForm(page: Page) {
  await page.goto(newAttendeeUrl);
  await expect(page.getByRole("heading", { name: "Add attendee" })).toBeVisible();
  await expect(submit(page)).toBeEnabled();
}

async function registeredCount(page: Page) {
  const text = await page.getByText(/^\d+ registered$/).textContent();
  return Number(text?.match(/\d+/)?.[0]);
}

test.describe("adding an attendee", () => {
  test("full details: saved, given a registration ID, and listed on the event", async ({
    page,
  }) => {
    const name = unique("Ngozi Adeyemi");

    await page.goto(eventUrl);
    await expect(page.getByText(/^\d+ registered$/)).toBeVisible();
    const before = await registeredCount(page);

    await page.getByRole("link", { name: "Add attendee" }).click();
    await expect(page).toHaveURL(new RegExp(`${newAttendeeUrl}$`));
    await expect(submit(page)).toBeEnabled();

    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email").fill("Ngozi.Adeyemi@Example.com");
    await page.getByLabel("Company").fill("Kora Labs");
    await page.getByLabel("Role").selectOption("FOUNDER");
    await page.getByLabel("Heard about it via").selectOption("REFERRAL");
    await page.getByRole("spinbutton", { name: "Age" }).fill("31");
    await page.getByLabel("Gender").selectOption("FEMALE");
    await page.getByLabel("Location").fill("Lagos");
    await submit(page).click();

    const saved = page.getByRole("status");
    await expect(saved).toContainText(`${name} is registered.`);
    const registrationId = (await saved.getByText(/^REG-/).textContent())!;
    expect(registrationId).toMatch(/^REG-[0-9A-F]{8}$/);

    await page.getByRole("link", { name: "Back to event", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${eventUrl}$`));
    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row).toContainText(registrationId);
    await expect(row).toContainText("Founder");
    await expect(page.getByRole("button", { name: `Check in ${name}` })).toBeVisible();
    await expect(page.getByText(`${before + 1} registered`, { exact: true })).toBeVisible();
  });

  test("name and email alone are enough", async ({ page }) => {
    const name = unique("Tunde Bello");
    await openForm(page);
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email").fill("tunde@example.com");
    await submit(page).click();
    await expect(page.getByRole("status")).toContainText(`${name} is registered.`);
  });

  test("'Add another' gives an empty form and a different registration ID", async ({
    page,
  }) => {
    await openForm(page);
    await page.getByLabel("Full name").fill(unique("First Person"));
    await page.getByLabel("Email").fill("first@example.com");
    await submit(page).click();
    const firstId = await page.getByRole("status").getByText(/^REG-/).textContent();

    await page.getByRole("button", { name: "Add another" }).click();
    await expect(page.getByLabel("Full name")).toHaveValue("");
    await expect(page.getByLabel("Email")).toHaveValue("");

    await page.getByLabel("Full name").fill(unique("Second Person"));
    await page.getByLabel("Email").fill("second@example.com");
    await submit(page).click();
    const secondId = page.getByRole("status").getByText(/^REG-/);
    await expect(secondId).not.toHaveText(firstId!);
  });

  test("'Edit attendee' opens the new attendee with their details", async ({
    page,
  }) => {
    const name = unique("Chidi Eze");
    await openForm(page);
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email").fill("chidi@example.com");
    await page.getByLabel("Location").fill("Abuja");
    await submit(page).click();

    await page.getByRole("link", { name: "Edit attendee" }).click();
    await expect(page).toHaveURL(/\/attendees\/[^/]+\/edit$/);
    await expect(page.getByLabel("Full name")).toHaveValue(name);
    await expect(page.getByLabel("Email")).toHaveValue("chidi@example.com");
    await expect(page.getByLabel("Location")).toHaveValue("Abuja");
  });

  test("the new attendee can be found by registration ID", async ({ page }) => {
    const name = unique("Sam Search");
    await openForm(page);
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email").fill("sam@example.com");
    await submit(page).click();
    const registrationId = (await page
      .getByRole("status")
      .getByText(/^REG-/)
      .textContent())!;

    await page.getByRole("link", { name: "Back to event", exact: true }).click();
    await page.getByPlaceholder(/Name or registration ID/).fill(registrationId);
    const rows = page.getByRole("listitem").filter({ hasText: "REG-" });
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText(name);
  });
});

test.describe("form validation", () => {
  test("an empty form is not submitted", async ({ page }) => {
    await openForm(page);
    await submit(page).click();
    await expect(page.getByRole("status")).toHaveCount(0);
    expect(
      await page
        .getByLabel("Full name")
        .evaluate((el: HTMLInputElement) => el.validity.valueMissing),
    ).toBe(true);
  });

  test("a malformed email is not submitted", async ({ page }) => {
    await openForm(page);
    await page.getByLabel("Full name").fill("Bad Email");
    await page.getByLabel("Email").fill("not-an-email");
    await submit(page).click();
    await expect(page.getByRole("status")).toHaveCount(0);
    expect(
      await page
        .getByLabel("Email")
        .evaluate((el: HTMLInputElement) => el.validity.typeMismatch),
    ).toBe(true);
  });

  test("an age over 120 is not submitted", async ({ page }) => {
    await openForm(page);
    await page.getByLabel("Full name").fill("Too Old");
    await page.getByLabel("Email").fill("old@example.com");
    await page.getByRole("spinbutton", { name: "Age" }).fill("121");
    await submit(page).click();
    await expect(page.getByRole("status")).toHaveCount(0);
    expect(
      await page
        .getByRole("spinbutton", { name: "Age" })
        .evaluate((el: HTMLInputElement) => el.validity.rangeOverflow),
    ).toBe(true);
  });

  test("source 'Other' asks where, and keeps what was typed when it is left blank", async ({
    page,
  }) => {
    await openForm(page);
    const where = page.getByLabel("Where did they hear about it?");
    await expect(where).toHaveCount(0);

    await page.getByLabel("Full name").fill("Olu Other");
    await page.getByLabel("Email").fill("olu@example.com");
    await page.getByLabel("Heard about it via").selectOption("OTHER");
    await expect(where).toBeVisible();
    await submit(page).click();

    await expect(
      page.getByText("Check the highlighted fields and try again."),
    ).toBeVisible();
    await expect(page.getByText("Say where they heard about the event.")).toBeVisible();
    await expect(where).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Full name")).toHaveValue("Olu Other");
    await expect(page.getByLabel("Email")).toHaveValue("olu@example.com");

    await where.fill("A friend at the co-working space");
    await submit(page).click();
    await expect(page.getByRole("status")).toContainText("Olu Other is registered.");
  });
});

test.describe("demographics", () => {
  test("age and gender are saved, and can be changed or cleared", async ({
    page,
  }) => {
    const name = unique("Demo Graphics");
    await openForm(page);
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email").fill("demo@example.com");
    await page.getByRole("spinbutton", { name: "Age" }).fill("42");
    await page.getByLabel("Gender").selectOption("NON_BINARY");
    await submit(page).click();

    await page.getByRole("link", { name: "Edit attendee" }).click();
    await expect(page).toHaveURL(/\/attendees\/[^/]+\/edit$/);
    const editUrl = page.url();
    const age = page.getByRole("spinbutton", { name: "Age" });
    const gender = page.getByLabel("Gender");
    await expect(age).toHaveValue("42");
    await expect(gender).toHaveValue("NON_BINARY");

    await age.fill("43");
    await gender.selectOption("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(new RegExp(`${eventUrl}$`));

    await page.goto(editUrl);
    await expect(age).toHaveValue("43");
    await expect(gender).toHaveValue("");
  });
});
