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
import {
  guestEventLimitReached,
  guestLimitError,
} from "@/lib/guest-usage";
import { GUEST_EVENT_LIMIT } from "@/lib/guest-limits";

/**
 * /events (needs a workspace: an account or a guest session, see
 * lib/workspace.ts)
 * - GET /events -> the current workspace's events
 * - GET /events?isPub=true -> those, plus every public event
 * - POST /events -> creates an event; body: name, description, date,
 *   startTime, endTime, location, isPublic
 * Guests past GUEST_EVENT_LIMIT get 403 with code GUEST_LIMIT.
 */

export async function GET(request: Request) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;
    const includePublic =
      new URL(request.url).searchParams.get("isPub") === "true";

    const where = includePublic
      ? { OR: [{ organizationId }, { isPublic: true }] }
      : { organizationId };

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
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;

    // Guest mode is a trial: past its allowance, creating needs an account
    if (await guestEventLimitReached(organizationId))
      return guestLimitError(
        `A guest workspace can hold ${GUEST_EVENT_LIMIT} event${GUEST_EVENT_LIMIT === 1 ? "" : "s"}. Sign up or log in to create more.`,
      );

    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);

    const { data, errors: eventErrors } = parseEventInput(body);

    const errors = [...eventErrors];
    if (errors.length)
      return NextResponse.json(
        { error: "Validation failed.", details: errors },
        { status: 400 },
      );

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
