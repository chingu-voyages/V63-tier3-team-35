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
import { guestLimitError, guestPromoLimitReached } from "@/lib/guest-usage";
import { GUEST_PROMO_LIMIT } from "@/lib/guest-limits";
import { isPastEvent } from "@/lib/event-format";
import { AiServiceError } from "@/lib/ai-config/json-completion";
import {
  parsePromoBrief,
  writePromoCopy,
  type PromoRevision,
} from "@/lib/promo-copy";
import {
  PROMO_LIMITS,
  REQUIRED_DETAILS,
  missingDetails,
  type PromoBrief,
} from "@/lib/promo-details";

type Context = { params: Promise<{ eventId: string }> };

// Up to two 40-second attempts at the model (see requestJson)
export const maxDuration = 90;

/** How many drafts the event page is given: the latest and its history */
const DRAFT_HISTORY = 20;

/** `code` on the 422 when the event lacks a detail the copy has to state */
const MISSING_DETAILS_CODE = "MISSING_DETAILS";

/**
 * /events/:eventId/promo
 *
 *  - GET  -> { drafts }: the event's saved promotional copy, newest first
 *  - POST -> writes new copy with the AI service, saves it as a draft and
 *         returns it as { draft } (201). Two shapes of body:
 *           { targetAudience, purpose, tone, callToAction }
 *             a first draft from the organizer's brief
 *           { parentDraftId, revisionRequest }
 *             a changed version of an existing draft ("make it shorter");
 *             the brief is carried over from that draft
 *         Answers 422 with `code: "MISSING_DETAILS"` and `missing` when the
 *         event has no date, time, location or registration link: the copy
 *         states those, and they are asked for rather than made up.
 *
 * Both are limited to the workspace that owns the event. Only the event's
 * own details and the brief are sent to the model, never attendees.
 */

export async function GET(_request: Request, { params }: Context) {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const { eventId } = await params;
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;

    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
      select: { id: true },
    });
    if (!event) return jsonError("Event not found.", 404);

    const drafts = await prisma.promoDraft.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      take: DRAFT_HISTORY,
    });
    return NextResponse.json({ drafts });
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
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;
    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.", 400);

    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
    });
    if (!event) return jsonError("Event not found.", 404);
    if (isPastEvent(event))
      return jsonError(
        "This event is over, so there is nothing left to promote.",
        409,
      );

    const missing = missingDetails(event);
    if (missing.length) {
      const labels = REQUIRED_DETAILS.filter(({ key }) =>
        missing.includes(key),
      ).map(({ label }) => label.toLowerCase());
      return NextResponse.json(
        {
          error: `Add the event's ${labels.join(" and ")} first. Promotional copy only states details you have confirmed.`,
          code: MISSING_DETAILS_CODE,
          missing,
        },
        { status: 422 },
      );
    }

    let brief: PromoBrief;
    let revision: PromoRevision | undefined;
    let parentDraftId: string | null = null;
    if (body.parentDraftId !== undefined) {
      const change =
        typeof body.revisionRequest === "string"
          ? body.revisionRequest.trim()
          : "";
      if (!change)
        return NextResponse.json(
          {
            error: "Validation failed.",
            fieldErrors: { revisionRequest: "Say what you'd like changed." },
          },
          { status: 400 },
        );
      if (change.length > PROMO_LIMITS.revisionRequest)
        return NextResponse.json(
          {
            error: "Validation failed.",
            fieldErrors: {
              revisionRequest: `Keep this under ${PROMO_LIMITS.revisionRequest} characters.`,
            },
          },
          { status: 400 },
        );
      const parent = await prisma.promoDraft.findFirst({
        where: { id: String(body.parentDraftId), eventId },
      });
      if (!parent) return jsonError("Draft not found.", 404);
      parentDraftId = parent.id;
      brief = {
        targetAudience: parent.targetAudience,
        purpose: parent.purpose,
        tone: parent.tone as PromoBrief["tone"],
        callToAction: parent.callToAction,
      };
      revision = {
        request: change,
        current: {
          emailSubject: parent.emailSubject,
          emailBody: parent.emailBody,
          socialCaption: parent.socialCaption,
        },
      };
    } else {
      const parsed = parsePromoBrief(body);
      if (parsed.errors)
        return NextResponse.json(
          { error: "Validation failed.", fieldErrors: parsed.errors },
          { status: 400 },
        );
      brief = parsed.data;
    }

    // Checked before the model is called, so a refused guest costs nothing
    if (await guestPromoLimitReached(organizationId))
      return guestLimitError(
        `Guests can generate ${GUEST_PROMO_LIMIT} drafts. Sign up or log in to write more.`,
      );

    let copy: Awaited<ReturnType<typeof writePromoCopy>>;
    try {
      copy = await writePromoCopy(event, brief, revision);
    } catch (error) {
      if (error instanceof AiServiceError)
        return jsonError(error.message, error.status);
      throw error;
    }

    const draft = await prisma.promoDraft.create({
      data: {
        eventId,
        parentDraftId,
        ...brief,
        revisionRequest: revision?.request ?? null,
        ...copy,
      },
    });
    return NextResponse.json({ draft }, { status: 201 });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
