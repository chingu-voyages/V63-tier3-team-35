import { expect, test, type Page } from "@playwright/test";

// Accounts live in memory on the test server (lib/auth/index.ts), so every
// test makes its own
const PASSWORD = "correct-horse-battery";
const newEmail = () =>
  `organizer-${Math.random().toString(36).slice(2, 9)}@example.com`;

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByLabel("I agree to the Terms and Privacy Policy").check();
  await page.getByRole("button", { name: "Create account" }).click();
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("signing up opens the account's own workspace", async ({ page }) => {
  await signUp(page, "Ngozi Adeyemi", newEmail());

  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole("heading", { name: "Events" })).toBeVisible();
  // The workspace is named after the account, and is not a guest one
  await expect(page.getByText("Ngozi Adeyemi")).toBeVisible();
  await expect(page.getByText("guest mode")).toBeHidden();
  // The account button carries their own initials
  await expect(page.getByRole("button", { name: "Account menu" })).toHaveText(
    "NA",
  );
});

test("logging in returns to the same workspace, with what was saved in it", async ({
  page,
  context,
}) => {
  const email = newEmail();
  await signUp(page, "Tunde Bakare", email);
  await expect(page).toHaveURL(/\/events$/);

  const created = await page.request.post("/api/events", {
    data: {
      name: "Private Founders Dinner",
      eventType: "NETWORKING",
      date: "2099-03-01",
      startTime: "18:00",
      endTime: "21:00",
      timezone: "UTC",
      location: "Lagos",
      description: "Invite only.",
      expectedAttendance: 20,
      isPublic: false,
    },
  });
  expect(created.status()).toBe(201);

  // Signed out, the workspace is closed again
  await context.clearCookies();
  await page.goto("/events");
  await expect(page).toHaveURL(/\/#guest-access$/);

  await logIn(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByText("Tunde Bakare")).toBeVisible();
  await expect(page.getByText("Private Founders Dinner")).toBeVisible();
});

test("a wrong password is refused and opens nothing", async ({ page }) => {
  const email = newEmail();
  await signUp(page, "Amara Obi", email);
  await expect(page).toHaveURL(/\/events$/);
  await page.context().clearCookies();

  await logIn(page, email, "not-the-password");
  await expect(
    page.getByText("That email and password don't match an account."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  // An address with no account gets the same answer
  await logIn(page, newEmail(), PASSWORD);
  await expect(
    page.getByText("That email and password don't match an account."),
  ).toBeVisible();

  await page.goto("/events");
  await expect(page).toHaveURL(/\/#guest-access$/);
});

test("an email that already has an account cannot sign up again", async ({
  page,
}) => {
  const email = newEmail();
  await signUp(page, "Kemi Ade", email);
  await expect(page).toHaveURL(/\/events$/);
  await page.context().clearCookies();

  await signUp(page, "Someone Else", email);
  await expect(
    page.getByText("An account with this email already exists."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
});

test("signing out from the account menu closes the workspace", async ({
  page,
}) => {
  const email = newEmail();
  await signUp(page, "Bisi Alade", email);
  await expect(page).toHaveURL(/\/events$/);

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  // Back on the home page, and the session really is gone
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Instant Guest Access")).toBeVisible();
  await page.goto("/events");
  await expect(page).toHaveURL(/\/#guest-access$/);
  expect((await page.request.get("/api/events")).status()).toBe(401);

  // The account is still there to log back in to
  await logIn(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByText("Bisi Alade")).toBeVisible();
});
