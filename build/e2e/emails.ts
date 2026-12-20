import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * The test server sends no email. With no RESEND_API_KEY, lib/email.ts
 * appends each one to this file instead (playwright.config.ts points
 * EMAIL_LOG_FILE at it), and tests read them back from here.
 */
export const EMAIL_LOG_FILE = path.join(
  os.tmpdir(),
  "eventrix-e2e-emails.jsonl",
);

type LoggedEmail = { to: string; subject: string; text: string };

async function emailsTo(address: string): Promise<LoggedEmail[]> {
  const raw = await readFile(EMAIL_LOG_FILE, "utf-8").catch(() => "");
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LoggedEmail)
    .filter((email) => email.to === address);
}

/** How many emails have gone to this address so far */
export const emailCount = async (address: string) =>
  (await emailsTo(address)).length;

/** Waits for the newest email to this address and returns the link in it */
export async function latestLinkTo(address: string): Promise<string> {
  // Sent after the response (see sendResetPassword), so it can lag a little
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const link = (await emailsTo(address)).at(-1)?.text.match(/https?:\/\/\S+/);
    if (link) return link[0];
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`No email with a link was sent to ${address}`);
}
