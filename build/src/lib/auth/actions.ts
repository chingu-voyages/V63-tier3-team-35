"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma, requireOrganization, revokeGuestSession } from "@/lib/db";

/**
 * Moves the guest workspace in this browser to the account that just signed
 * up or logged in, then ends the guest session. A new account takes the
 * workspace over; an existing one gets its events. Both sessions are read
 * from cookies, so it can only move the caller's own data.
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
