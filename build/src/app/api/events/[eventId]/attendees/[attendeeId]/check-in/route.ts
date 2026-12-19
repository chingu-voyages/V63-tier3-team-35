import { NextResponse } from "next/server";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  jsonError,
  rejectCrossOrigin,
} from "@/lib/db";
import { authorizeWorkspace } from "@/lib/workspace";

type Context = { params: Promise<{ eventId: string; attendeeId: string }> };

/**
 * /events/:eventId/attendees/:attendeeId/check-in
 *
 *  - POST   -> checks the attendee in and returns the new
 *         `checkIn` (201). If they are already checked in
 *         it answers 409 with the existing `checkIn`, so
 *         the original time is kept and nothing is counted
 *         twice.
 *  - DELETE -> undoes the check-in and returns `checkIn: null`.
 *         Safe to repeat.
 *
 * Both are limited to the workspace that owns the event, which is read from
 * the session (lib/workspace.ts) and never from the request.
 */

/** True when the attendee belongs to an event this workspace owns */
async function ownsAttendee(
  eventId: string,
  attendeeId: string,
  organizationId: string,
) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizationId },
    select: { id: true },
  });
  if (!event) return false;
  return Boolean(
    await prisma.attendee.findFirst({ where: { id: attendeeId, eventId } }),
  );
}

export async function POST(request: Request, { params }: Context) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId, attendeeId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;
    if (!(await ownsAttendee(eventId, attendeeId, organizationId)))
      return jsonError("Attendee not found.", 404);

    try {
      const checkIn = await prisma.checkIn.create({ data: { attendeeId } });
      return NextResponse.json({ checkIn }, { status: 201 });
    } catch (error) {
      // CheckIn.attendeeId is unique, so the database is what rejects a
      // second check-in — two organizers tapping at once cannot both win.
      if ((error as { code?: string } | null)?.code !== "P2002") throw error;
      const checkIn = await prisma.checkIn.findUnique({
        where: { attendeeId },
      });
      // Undone between the failed create and this read: let the caller retry
      if (!checkIn)
        return jsonError(
          "We couldn't record the check-in. Please try again.",
          409,
        );
      return NextResponse.json(
        { error: "This attendee is already checked in.", checkIn },
        { status: 409 },
      );
    }
  } catch (error) {
    return handleDatabaseError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId, attendeeId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;
    if (!(await ownsAttendee(eventId, attendeeId, organizationId)))
      return jsonError("Attendee not found.", 404);

    await prisma.checkIn.deleteMany({ where: { attendeeId } });
    return NextResponse.json({ checkIn: null });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
