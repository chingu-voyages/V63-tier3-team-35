import { getOrganizationId } from "@/lib/auth";
import { createGuestSession, requireOrganization } from "@/lib/db";

/**
 * The organization behind the current request: a signed-in account first,
 * then a guest session cookie. Null when the visitor has neither.
 *
 * Safe to call while rendering. Both lookups are caught because the session
 * helpers can throw there (an expired guest cookie cannot be cleared during
 * render), and "no organization" is the right answer in that case.
 */
export async function getCurrentOrganizationId(): Promise<string | null> {
  const signedIn = await getOrganizationId().catch(() => null);
  if (signedIn) return signedIn;
  return requireOrganization().catch(() => null);
}

/**
 * Like getCurrentOrganizationId, but starts a guest workspace when there is
 * none. Sets a cookie, so only call it from a Server Action or Route Handler.
 */
export async function ensureOrganizationId(guestName: string): Promise<string> {
  const existing = await getCurrentOrganizationId();
  if (existing) return existing;
  const organization = await createGuestSession(guestName);
  return organization.id;
}
