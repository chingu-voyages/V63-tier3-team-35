import { NextResponse } from "next/server";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  jsonError,
  readJson,
  rejectCrossOrigin,
  parseEventInput,
} from "@/lib/db";

type Context = { params: Promise<{ eventId: string }> };

/**
 * --- get details about a specific event by id. ---
 * (endpoint)
 *  - events/:id (GET) --> returns details about a specific event by id
 *    ---> returns all event fields. with a nested JSON object of attendees with their user details.
 *    ---> for the owning workspace, also `checkedInCount`: attendees checked in so far.
 * */

export async function GET(request: Request, { params }: Context) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const { eventId } = await params;
    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get("orgId");

    if (organizationId) {
      const ownedEvent = await prisma.event.findFirst({
        where: { id: eventId, organizationId },
        include: { _count: { select: { attendees: true } } },
      });
      if (ownedEvent) {
        // Attendance is the organizer's to see, so only the owning workspace
        // gets it; public viewers below do not.
        const checkedInCount = await prisma.checkIn.count({
          where: { attendee: { eventId } },
        });
        return NextResponse.json({
          event: { ...ownedEvent, checkedInCount },
        });
      } else {
        const publicEvent = await prisma.event.findFirst({
          where: { id: eventId, isPublic: true },
          include: { _count: { select: { attendees: true } } },
        });
        if (publicEvent) return NextResponse.json({ event: publicEvent });
      }
    }

    return NextResponse.json({ error: "Event not found." }, { status: 404 });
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
    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get("orgId");
    if (!organizationId) return jsonError("Sign in to update events.", 401);
    const { eventId } = await params;
    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);
    const { data, errors } = parseEventInput(body, true);
    if (errors.length)
      return NextResponse.json(
        { error: "Validation failed.", details: errors },
        { status: 400 },
      );
    if (!Object.keys(data).length)
      return jsonError("Provide at least one event field to update.", 400);
    const result = await prisma.event.updateMany({
      // Was `{ eventId, organizationId }`: Event's id field is `id`, not
      // `eventId`, so this previously matched zero rows and every save
      // silently 404'd.
      where: { id: eventId, organizationId },
      data: data as never,
    });
    if (!result.count) return jsonError("Event not found.", 404);
    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
    });
    return NextResponse.json({ event });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
