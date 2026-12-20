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
import { authorizeWorkspace } from "@/lib/workspace";

type Context = { params: Promise<{ eventId: string }> };

/**
 * GET /events/:id -> the event with its attendees and their users. The owning
 * workspace also gets `checkedInCount`.
 */

export async function GET(_request: Request, { params }: Context) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const { eventId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;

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
    }

    const publicEvent = await prisma.event.findFirst({
      where: { id: eventId, isPublic: true },
      include: { _count: { select: { attendees: true } } },
    });
    if (publicEvent) return NextResponse.json({ event: publicEvent });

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
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;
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
      // Event's id field is `id`, not `eventId`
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
