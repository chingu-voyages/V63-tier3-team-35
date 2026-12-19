"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma, requireOrganization, revokeGuestSession } from "@/lib/db";

/**
 * "Save workspace": hands the guest workspace in this browser to the account
 * that has just signed up or logged in, then ends the guest session. Call it
 * right after a successful signUp / signIn, before going to /events.
 *
 *  - A new account takes the guest workspace over as its own: same name,
 *    same events, no longer a guest.
 *  - An account that already has a workspace keeps it, and the guest's events
 *    are moved into it.
 *
 * Does nothing without both a signed-in session and a guest session, and both
 * are read from cookies here, so it can only ever move the caller's own data.
 */
export async function claimGuestWorkspace(): Promise<void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return;

  const guestId = await requireOrganization();
  if (!guestId) return;

  const guest = await prisma.organization.findUnique({
    where: { id: guestId },
    select: { id: true, isGuest: true, userId: true },
  });
  if (guest?.isGuest && !guest.userId) {
    const own = await prisma.organization.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (own)
      await prisma.event.updateMany({
        where: { organizationId: guest.id },
        data: { organizationId: own.id },
      });
    else
      await prisma.organization.update({
        where: { id: guest.id },
        data: { userId: session.user.id, isGuest: false },
      });
  }

  await revokeGuestSession();
}
