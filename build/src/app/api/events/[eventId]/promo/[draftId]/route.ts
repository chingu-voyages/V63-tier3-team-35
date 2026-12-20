import { NextResponse } from "next/server";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  jsonError,
  readJson,
  rejectCrossOrigin,
} from "@/lib/db";
import { authorizeWorkspace } from "@/lib/workspace";
import { parsePromoCopy } from "@/lib/promo-copy";

type Context = { params: Promise<{ eventId: string; draftId: string }> };

/**
 * /events/:eventId/promo/:draftId
 *
 *  - PATCH -> saves the organizer's own edits to a draft's
 *         { emailSubject, emailBody, socialCaption } and returns it as
 *         { draft }, marked `editedByUser`. No AI is involved, and the
 *         organizer's wording is saved as written.
 *
 * Limited to the workspace that owns the event.
 */
export async function PATCH(request: Request, { params }: Context) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const { eventId, draftId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;
    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);

    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
      select: { id: true },
    });
    if (!event) return jsonError("Event not found.", 404);
    const existing = await prisma.promoDraft.findFirst({
      where: { id: draftId, eventId },
    });
    if (!existing) return jsonError("Draft not found.", 404);

    const parsed = parsePromoCopy(body);
    if (parsed.errors)
      return NextResponse.json(
        { error: "Validation failed.", fieldErrors: parsed.errors },
        { status: 400 },
      );

    const draft = await prisma.promoDraft.update({
      where: { id: draftId },
      data: { ...parsed.data, editedByUser: true },
    });
    return NextResponse.json({ draft });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
