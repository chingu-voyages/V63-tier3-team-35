"use server";

import { guestAccessSchema } from "@/lib/auth/schema";
import { ensureOrganizationId } from "@/lib/workspace";

/**
 * Starts the guest workspace behind "Continue as guest" and sets its session
 * cookie. A visitor who already has a workspace keeps it.
 */
export async function startGuestSession(
  input: unknown,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const parsed = guestAccessSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "Check the form and try again." };

  try {
    await ensureOrganizationId(parsed.data.organization);
    return { ok: true };
  } catch (error) {
    console.error("startGuestSession failed", error);
    return {
      ok: false,
      message: "We couldn't start your guest workspace. Please try again.",
    };
  }
}
