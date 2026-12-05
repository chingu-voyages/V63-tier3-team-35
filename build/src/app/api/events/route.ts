import { NextResponse } from "next/server";
import { validateOrganizationId } from "@/lib/auth";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  jsonError,
  readJson,
  rejectCrossOrigin,
  parseEventInput,
} from "@/lib/db";

/**
 * /events
 *
 *  - GET  /events                        -> all public events
 *  - GET  /events?orgId=<id>             -> all events for the given orgId
 *  - GET  /events?orgId=<id>&isPub=true  -> events for the given orgId, plus all public events
 *  - POST /events                        -> creates a new event for the current user's organization
 *      Request body:
 *        - name, description, date, startTime, endTime, location (strings)
 *        - isPublic (boolean)
 *        - organizationId (string, must match the caller's session org)
 *        - attendees (array of composite { User fields + Attendee fields } objects)
 */

export async function GET(request: Request) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const { searchParams } = new URL(request.url);
    const orgId = searchParams.get("orgId");
    const includePublic = searchParams.get("isPub") === "true";

    const where = !orgId
      ? { isPublic: true }
      : includePublic
        ? { OR: [{ organizationId: orgId }, { isPublic: true }] }
        : { organizationId: orgId };

    const events = await prisma.event.findMany({
      where,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      include: { _count: { select: { attendees: true } } },
    });
    return NextResponse.json({ events });
  } catch (error) {
    return handleDatabaseError(error);
  }
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);

    const { data, errors: eventErrors } = parseEventInput(body);

    const errors = [...eventErrors];
    if (errors.length)
      return NextResponse.json(
        { error: "Validation failed.", details: errors },
        { status: 400 },
      );

    const organizationId = await validateOrganizationId({
      organizationId: data.organizationId,
      createIfMissing: true,
    });

    const event = await prisma.event.create({
      data: {
        ...data,
        organizationId,
      } as never,
    });

    return NextResponse.json({ eventId: event.id }, { status: 201 });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
