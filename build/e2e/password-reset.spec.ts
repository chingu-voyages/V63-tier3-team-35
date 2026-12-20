import { expect, test, type Page } from "@playwright/test";
import { emailCount, latestLinkTo } from "./emails";

const OLD_PASSWORD = "correct-horse-battery";
const NEW_PASSWORD = "a-brand-new-password";
const newEmail = () =>
  `reset-${Math.random().toString(36).slice(2, 9)}@example.com`;

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(OLD_PASSWORD);
  await page.getByLabel("Confirm password").fill(OLD_PASSWORD);
  await page.getByLabel("I agree to the Terms and Privacy Policy").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/events$/);
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function requestReset(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText(email);
}

async function chooseNewPassword(page: Page, password: string) {
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm new password").fill(password);
  await page.getByRole("button", { name: "Change password" }).click();
}

test("the emailed link sets a new password, once", async ({
  page,
  browser,
}) => {
  const email = newEmail();
  await signUp(page, "Ngozi Adeyemi", email);

  // The request comes from a browser that is not signed in
  const visitor = await (await browser.newContext()).newPage();
  await requestReset(visitor, email);

  const link = await latestLinkTo(email);
  await visitor.goto(link);
  await expect(visitor).toHaveURL(/\/reset-password\?token=/);
  await chooseNewPassword(visitor, NEW_PASSWORD);
  await expect(
    visitor.getByRole("heading", { name: "Password changed" }),
  ).toBeVisible();

  // The browser that was signed in all along has been signed out
  await page.goto("/events");
  await expect(page).toHaveURL(/\/#guest-access$/);

  // Only the new password works now
  await logIn(visitor, email, OLD_PASSWORD);
  await expect(
    visitor.getByText("That email and password don't match an account."),
  ).toBeVisible();
  await logIn(visitor, email, NEW_PASSWORD);
  await expect(visitor).toHaveURL(/\/events$/);
  await expect(visitor.getByText("Ngozi Adeyemi")).toBeVisible();

  // And the link cannot be used a second time
  await visitor.goto(link);
  await expect(
    visitor.getByRole("heading", { name: "This link has expired" }),
  ).toBeVisible();
  await expect(
    visitor.getByRole("link", { name: "Send a new one" }),
  ).toHaveAttribute("href", "/forgot-password");
});

test("an address with no account gets the same answer and no email", async ({
  page,
}) => {
  const stranger = newEmail();
  await requestReset(page, stranger);
  // Long enough for an email to have been written, had one been sent
  await page.waitForTimeout(1000);
  expect(await emailCount(stranger)).toBe(0);
});

test("the new password is checked before it is sent", async ({ page }) => {
  const email = newEmail();
  await signUp(page, "Tunde Bakare", email);
  await page.context().clearCookies();
  await requestReset(page, email);
  await page.goto(await latestLinkTo(email));

  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByLabel("Confirm new password").fill("short");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(
    page.getByText("Password must be at least 8 characters"),
  ).toBeVisible();

  await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm new password").fill("something-else-1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();

  // Nothing changed: the old password still signs in
  await logIn(page, email, OLD_PASSWORD);
  await expect(page).toHaveURL(/\/events$/);
});

test("the reset page without a valid link says so", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(
    page.getByRole("heading", { name: "This link has expired" }),
  ).toBeVisible();

  await page.goto("/reset-password?token=made-up-token");
  await chooseNewPassword(page, NEW_PASSWORD);
  await expect(
    page.getByRole("heading", { name: "This link has expired" }),
  ).toBeVisible();
});
