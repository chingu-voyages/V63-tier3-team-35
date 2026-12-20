import { appendFile } from "node:fs/promises";

type Email = { to: string; subject: string; text: string };

/**
 * Sends a plain-text email through Resend when RESEND_API_KEY is set
 * (EMAIL_FROM must be on a domain verified there). Without a key, development
 * prints the email to the console and to EMAIL_LOG_FILE, which the browser
 * tests read; production logs an error without the body, so reset links stay
 * out of logs. Never throws.
 */
export async function sendEmail({ to, subject, text }: Email): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        `[email] "${subject}" was not sent: RESEND_API_KEY is not set.`,
      );
      return;
    }
    console.info(
      `[email] Not sent (no RESEND_API_KEY). To: ${to}\nSubject: ${subject}\n\n${text}\n`,
    );
    if (process.env.EMAIL_LOG_FILE)
      await appendFile(
        process.env.EMAIL_LOG_FILE,
        `${JSON.stringify({ to, subject, text })}\n`,
      ).catch((error) => console.error("[email] log file failed", error));
    return;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Eventrix <onboarding@resend.dev>",
        to: [to],
        subject,
        text,
      }),
    });
    if (!response.ok)
      console.error(
        `[email] "${subject}" was not sent: Resend answered ${response.status}`,
        await response.text().catch(() => ""),
      );
  } catch (error) {
    console.error(`[email] "${subject}" was not sent`, error);
  }
}
