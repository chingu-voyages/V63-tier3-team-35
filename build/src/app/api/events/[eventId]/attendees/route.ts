import { randomUUID } from "node:crypto";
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

type Context = { params: Promise<{ eventId: string }> };

const EMAIL = /^\S+@\S+\.\S+$/;

/**
 * /events/:eventId/attendees
 *
 *  - GET  ?orgId=<id>  -> the event's attendees, newest first, each with its
 *                         `user` (name, email, city, company, age, gender)
 *                         and `checkIn`
 *                         (null until they are checked in) attached
 *  - POST ?orgId=<id>  -> registers one attendee; the registration ID is
 *                         generated here and returned
 *
 * Both are limited to the workspace that owns the event.
 */

async function findOwnedEvent(eventId: string, organizationId: string) {
  return prisma.event.findFirst({
    where: { id: eventId, organizationId },
    select: { id: true },
  });
}

export async function GET(request: Request, { params }: Context) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId } = await params;
    const organizationId = new URL(request.url).searchParams.get("orgId");
    if (!organizationId) return jsonError("Sign in to view attendees.", 401);
    if (!(await findOwnedEvent(eventId, organizationId)))
      return jsonError("Event not found.", 404);

    const rows = await prisma.attendee.findMany({
      where: { eventId },
      orderBy: { registeredAt: "desc" },
    });
    const attendees = await attachAttendeeUsers(
      prisma,
      await attachCheckIns(prisma, rows),
    );
    return NextResponse.json({ attendees });
  } catch (error) {
    return handleDatabaseError(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId } = await params;
    const organizationId = new URL(request.url).searchParams.get("orgId");
    if (!organizationId) return jsonError("Sign in to add attendees.", 401);

    // Only the event's own workspace may add to it
    if (!(await findOwnedEvent(eventId, organizationId)))
      return jsonError("Event not found.", 404);

    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);
    const { data, errors } = parseAttendeeInput(body);
    if (!data.email) errors.push("email is required");
    else if (!EMAIL.test(data.email)) errors.push("email is not valid");
    if (errors.length)
      return NextResponse.json(
        { error: "Validation failed.", details: errors },
        { status: 400 },
      );

    // The person and their registration are saved together or not at all
    const attendee = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: data.fullName,
          email: data.email.toLowerCase(),
          city: data.city || null,
          company: data.company || null,
          age: data.age ?? null,
          gender: data.gender ?? null,
        },
      });
      const created = await tx.attendee.create({
        data: {
          eventId,
          userId: user.id,
          // Always generated here, never taken from the request
          registrationId: `REG-${randomUUID().slice(0, 8).toUpperCase()}`,
          attendeeRole: data.attendeeRole ?? null,
          promoSourceCode: data.promoSourceCode ?? null,
          promoSourceOther: data.promoSourceOther || null,
          // Event.attendees is a many-to-many relation in schema.prisma, and
          // the event's attendee count reads that link, not `eventId`
          event: { connect: { id: eventId } },
        },
      });
      return { ...created, user };
    });

    return NextResponse.json({ attendee }, { status: 201 });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
