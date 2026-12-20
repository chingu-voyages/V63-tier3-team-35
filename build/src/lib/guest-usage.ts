import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  GUEST_ANALYSIS_LIMIT,
  GUEST_EVENT_LIMIT,
  GUEST_LIMIT_CODE,
  GUEST_PROMO_LIMIT,
} from "@/lib/guest-limits";

/** The ids of a guest workspace's events, or null when it is an account's */
async function guestEventIds(organizationId: string) {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { isGuest: true },
  });
  if (!organization?.isGuest) return null;
  const events = await prisma.event.findMany({
    where: { organizationId },
    select: { id: true },
  });
  return events.map((event) => event.id);
}

/** True when this is a guest workspace that already holds all it may */
export async function guestEventLimitReached(organizationId: string) {
  const eventIds = await guestEventIds(organizationId);
  return eventIds !== null && eventIds.length >= GUEST_EVENT_LIMIT;
}

/**
 * True when a guest workspace has used up its analyses and `eventId` would
 * be one more. An event it has already analysed can always be run again.
 */
export async function guestAnalysisLimitReached(
  organizationId: string,
  eventId: string,
) {
  const eventIds = await guestEventIds(organizationId);
  if (eventIds === null) return false;
  const saved = await Promise.all(
    eventIds.map((id) =>
      prisma.eventAnalysis.findUnique({ where: { eventId: id } }),
    ),
  );
  const analysed = eventIds.filter((_, index) => saved[index]);
  return !analysed.includes(eventId) && analysed.length >= GUEST_ANALYSIS_LIMIT;
}

/** True when a guest workspace has generated all the promotional copy it may */
export async function guestPromoLimitReached(organizationId: string) {
  const eventIds = await guestEventIds(organizationId);
  if (eventIds === null) return false;
  if (!eventIds.length) return false;
  const drafts = await prisma.promoDraft.count({
    where: { eventId: { in: eventIds } },
  });
  return drafts >= GUEST_PROMO_LIMIT;
}

/** The 403 for a guest limit; the UI answers its `code` with a sign-up prompt */
export function guestLimitError(message: string) {
  return NextResponse.json(
    { error: message, code: GUEST_LIMIT_CODE },
    { status: 403 },
  );
}
