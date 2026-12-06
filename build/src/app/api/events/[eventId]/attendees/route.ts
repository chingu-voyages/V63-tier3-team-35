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
} from "@/lib/db";

type Context = { params: Promise<{ eventId: string }> };

export async function POST(request: Request, { params }: Context) {
  // 1. Guards, the same ones your PUT handler uses
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;

  try {
    const { eventId } = await params;
    const organizationId = new URL(request.url).searchParams.get("orgId");
    if (!organizationId) return jsonError("Sign in to add attendees.", 401);

    // 2. Ownership: only the event's own workspace may add to it
    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
      select: { id: true },
    });
    if (!event) return jsonError("Event not found.", 404);

    // 3. Validate with the helper that already exists
    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);
    const { data, errors } = parseAttendeeInput(body);
    if (errors.length)
      return NextResponse.json(
        { error: "Validation failed.", details: errors },
        { status: 400 },
      );

    // 4. Two writes that must succeed or fail together
    const attendee = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: data.fullName,
          email: data.email ?? null,
          city: data.city ?? null,
          company: data.company ?? null,
        },
      });
      return tx.attendee.create({
        data: {
          eventId,
          userId: user.id,
          registrationId:
            data.registrationId ??
            `REG-${randomUUID().slice(0, 8).toUpperCase()}`,
          attendeeRole: data.attendeeRole ?? null,
          promoSourceCode: data.promoSourceCode ?? null,
          promoSourceOther: data.promoSourceOther ?? null,
          event: { connect: { id: eventId } },
        },
      });
    });

    return NextResponse.json({ attendee }, { status: 201 });
  } catch (error) {
    return handleDatabaseError(error);
  }
}