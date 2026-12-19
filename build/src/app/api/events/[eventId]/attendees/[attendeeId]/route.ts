import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  jsonError,
  readJson,
  rejectCrossOrigin,
  parseAttendeeInput,
  attachAttendeeUsers,
  attachCheckIns,
} from "@/lib/db";
import { authorizeWorkspace } from "@/lib/workspace";

type Context = { params: Promise<{ eventId: string; attendeeId: string }> };

const EMAIL = /^\S+@\S+\.\S+$/;

/**
 * /events/:eventId/attendees/:attendeeId
 *
 *  - GET -> one attendee with its `user` and `checkIn` attached
 *  - PUT -> updates the person's details (fullName, email, city,
 *         company, age, gender) and their registration (attendeeRole,
 *         promoSourceCode, promoSourceOther). The registration
 *         ID never changes.
 *
 * Both are limited to the workspace that owns the event, which is read from
 * the session (lib/workspace.ts) and never from the request.
 */

/** The attendee, but only when it belongs to an event this workspace owns */
async function findOwnedAttendee(
  eventId: string,
  attendeeId: string,
  organizationId: string,
) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizationId },
    select: { id: true },
  });
  if (!event) return null;
  return prisma.attendee.findFirst({ where: { id: attendeeId, eventId } });
}

export async function GET(request: Request, { params }: Context) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId, attendeeId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;

    const row = await findOwnedAttendee(eventId, attendeeId, organizationId);
    if (!row) return jsonError("Attendee not found.", 404);
    const [attendee] = await attachAttendeeUsers(
      prisma,
      await attachCheckIns(prisma, [row]),
    );
    return NextResponse.json({ attendee });
  } catch (error) {
    return handleDatabaseError(error);
  }
}

export async function PUT(request: Request, { params }: Context) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId, attendeeId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;

    const existing = await findOwnedAttendee(
      eventId,
      attendeeId,
      organizationId,
    );
    if (!existing) return jsonError("Attendee not found.", 404);

    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);
    const { data, errors } = parseAttendeeInput(body, true);
    if (data.email !== undefined) {
      if (!data.email) errors.push("email is required");
      else if (!EMAIL.test(data.email)) errors.push("email is not valid");
    }
    if (errors.length)
      return NextResponse.json(
        { error: "Validation failed.", details: errors },
        { status: 400 },
      );

    // Split the flat input back into the two rows it is stored in. Only
    // fields that were sent are touched; registrationId is never editable.
    const userData: Prisma.UserUpdateInput = {};
    if (data.fullName !== undefined) userData.fullName = data.fullName;
    if (data.email !== undefined) userData.email = data.email.toLowerCase();
    if (data.city !== undefined) userData.city = data.city || null;
    if (data.company !== undefined) userData.company = data.company || null;
    if (data.age !== undefined) userData.age = data.age;
    if (data.gender !== undefined) userData.gender = data.gender;

    const attendeeData: Record<string, string | null> = {};
    if (data.attendeeRole !== undefined)
      attendeeData.attendeeRole = data.attendeeRole;
    if (data.promoSourceCode !== undefined)
      attendeeData.promoSourceCode = data.promoSourceCode;
    if (data.promoSourceOther !== undefined)
      attendeeData.promoSourceOther = data.promoSourceOther || null;

    if (!Object.keys(userData).length && !Object.keys(attendeeData).length)
      return jsonError("Provide at least one field to update.", 400);

    const row = await prisma.$transaction(async (tx) => {
      if (Object.keys(userData).length)
        await tx.user.update({
          where: { id: existing.userId },
          data: userData,
        });
      return Object.keys(attendeeData).length
        ? tx.attendee.update({ where: { id: attendeeId }, data: attendeeData })
        : existing;
    });

    const [attendee] = await attachAttendeeUsers(prisma, [row]);
    return NextResponse.json({ attendee });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
