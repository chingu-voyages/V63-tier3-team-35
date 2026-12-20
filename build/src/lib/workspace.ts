import { connection } from "next/server";
import { getOrganizationId, getSignedInUser } from "@/lib/auth";
import {
  createGuestSession,
  jsonError,
  prisma,
  requireOrganization,
} from "@/lib/db";

/** What the browser is told about the workspace it is signed in to */
export type CurrentWorkspace = {
  id: string;
  name: string;
  isGuest: boolean;
  /** The signed-in person's name (their email if they gave none); null for a guest */
  accountName: string | null;
};

/**
 * The organization behind the current request: a signed-in account first,
 * then a guest session; null with neither. The only source of the workspace
 * id: never take it from the URL or the request body.
 */
export async function getCurrentOrganizationId(): Promise<string | null> {
  // A session is only meaningful for a real request (its expiry is compared
  // with the current time), so never answer this while prerendering
  await connection();
  const signedIn = await getOrganizationId().catch(() => null);
  if (signedIn) return signedIn;
  return requireOrganization().catch(() => null);
}

/** getCurrentOrganizationId, with the name and kind the header shows */
export async function getCurrentWorkspace(): Promise<CurrentWorkspace | null> {
  const id = await getCurrentOrganizationId();
  if (!id) return null;
  const organization = await prisma.organization.findUnique({
    where: { id },
    select: { id: true, name: true, isGuest: true },
  });
  if (!organization) return null;
  // The header name comes from the account: a workspace can be named after an
  // organisation
  const user = organization.isGuest
    ? null
    : await getSignedInUser().catch(() => null);
  return { ...organization, accountName: user ? user.name || user.email : null };
}

/**
 * For Route Handlers: the caller's organization id, or the 401 Response to
 * return.
 *
 *   const workspace = await authorizeWorkspace();
 *   if (workspace instanceof Response) return workspace;
 */
export async function authorizeWorkspace(): Promise<string | Response> {
  return (
    (await getCurrentOrganizationId()) ??
    jsonError("Sign in or continue as a guest first.", 401)
  );
}

/**
 * Like getCurrentOrganizationId, but starts a guest workspace when there is
 * none. Sets a cookie: call it only from a Server Action or Route Handler.
 */
export async function ensureOrganizationId(guestName: string): Promise<string> {
  const existing = await getCurrentOrganizationId();
  if (existing) return existing;
  const organization = await createGuestSession(guestName);
  return organization.id;
}
