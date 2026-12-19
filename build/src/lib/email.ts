import { appendFile } from "node:fs/promises";

type Email = { to: string; subject: string; text: string };

/**
 * Sends a plain-text email through Resend (https://resend.com) when
 * RESEND_API_KEY is set. EMAIL_FROM is the sender, e.g.
 * "Eventrix <no-reply@yourdomain.com>", and must be on a domain verified in
 * Resend; without it Resend's test sender is used, which only delivers to the
 * address that owns the Resend account.
 *
 * Without a key nothing is sent:
 *  - in development the email is printed to the server console instead, so
 *    links in it can still be followed (and appended to EMAIL_LOG_FILE when
 *    that is set, which is how the browser tests read them);
 *  - in production that is a misconfiguration and is logged as an error,
 *    without the body, because reset links must not end up in logs.
 *
 * Never throws: callers send email as a side effect of something else, and a
 * mail failure should not change what the visitor is told.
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
