import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "correct-horse-battery";
const newEmail = () =>
  `guest-${Math.random().toString(36).slice(2, 9)}@example.com`;

const EVENT = {
  eventType: "NETWORKING",
  date: "2099-03-01",
  startTime: "18:00",
  endTime: "21:00",
  timezone: "UTC",
  location: "Lagos",
  description: "Invite only.",
  expectedAttendance: 20,
  isPublic: false,
};

/** Through the home page form, into an empty guest workspace */
async function continueAsGuest(page: Page, organization: string) {
  await page.goto("/");
  await page.getByLabel("Organization Name").fill(organization);
  await page.getByRole("combobox", { name: "Your Role" }).click();
  await page.getByRole("option", { name: "Organizer" }).click();
  await page.getByText("Start with empty workspace").click();
  await page.getByRole("button", { name: "CONTINUE AS GUEST" }).click();
  await expect(page).toHaveURL(/\/events$/);
}

const createEvent = (page: Page, name: string) =>
  page.request.post("/api/events", { data: { ...EVENT, name } });

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByLabel("I agree to the Terms and Privacy Policy").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/events$/);
}

test.describe("guest mode is a trial", () => {
  test("one event, then creating another asks them to sign up", async ({
    page,
  }) => {
    await continueAsGuest(page, "Kora Labs");

    expect((await createEvent(page, "Launch Night")).status()).toBe(201);

    // The server is what holds the line
    const second = await createEvent(page, "One Too Many");
    expect(second.status()).toBe(403);
    expect((await second.json()).code).toBe("GUEST_LIMIT");

    await page.reload();
    await expect(page.getByText("Launch Night")).toBeVisible();
    await page.getByRole("link", { name: "New event" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Sign up to create more events");
    await expect(dialog.getByRole("link", { name: "Sign up" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(page).toHaveURL(/\/events$/);

    // Going to the form directly ends in the same place
    await page.goto("/events/new");
    await expect(page.getByText("Sign up to create more events")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create event" }),
    ).toHaveCount(0);
  });

  test("'Save workspace' and the workspace name both ask them to sign up", async ({
    page,
  }) => {
    await continueAsGuest(page, "Kora Labs");
    const dialog = page.getByRole("dialog");

    await page.getByRole("button", { name: "Save workspace" }).click();
    await expect(dialog).toContainText("Sign up to save your workspace");
    await expect(dialog).toContainText("name, email and a password");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // No account, so nothing to sign out of: the menu offers the way in.
    // Its initials are the workspace's, the only name a guest has given.
    await expect(
      page.getByRole("button", { name: "Account menu" }),
    ).toHaveText("KL");
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("menuitem", { name: "Sign up" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Log in" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Switch workspace/ }).click();
    await expect(dialog).toContainText("Sign up to manage workspaces");
    await dialog.getByRole("link", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });
});

test.describe("saving a guest workspace", () => {
  test("signing up keeps the workspace and its event, and lifts the limit", async ({
    page,
  }) => {
    await continueAsGuest(page, "Kora Labs");
    expect((await createEvent(page, "Launch Night")).status()).toBe(201);

    await signUp(page, "Ngozi Adeyemi", newEmail());

    // Same workspace, now an account's: no guest badge, nothing to save
    await expect(page.getByText("Kora Labs")).toBeVisible();
    await expect(page.getByText("Launch Night")).toBeVisible();
    await expect(page.getByText("guest mode")).toBeHidden();
    // The workspace keeps its name, but the initials are now the person's
    await expect(
      page.getByRole("button", { name: "Account menu" }),
    ).toHaveText("NA");
    await expect(
      page.getByRole("button", { name: "Save workspace" }),
    ).toHaveCount(0);

    expect((await createEvent(page, "Second Event")).status()).toBe(201);
    await page.getByRole("link", { name: "New event" }).click();
    await expect(page).toHaveURL(/\/events\/new$/);
    await expect(page.getByRole("button", { name: "Create event" })).toBeVisible();
  });

  test("logging in to an existing account moves the guest's event into it", async ({
    page,
    context,
  }) => {
    const email = newEmail();
    await signUp(page, "Tunde Bakare", email);
    expect((await createEvent(page, "Already Mine")).status()).toBe(201);
    await context.clearCookies();

    await continueAsGuest(page, "Trial Run");
    expect((await createEvent(page, "Made As Guest")).status()).toBe(201);

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/events$/);

    await expect(page.getByText("Tunde Bakare")).toBeVisible();
    await expect(page.getByText("Already Mine")).toBeVisible();
    await expect(page.getByText("Made As Guest")).toBeVisible();
    await expect(page.getByText("guest mode")).toBeHidden();
  });
});
