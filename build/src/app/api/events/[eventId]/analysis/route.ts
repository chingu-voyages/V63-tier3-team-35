import { NextResponse } from "next/server";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  jsonError,
  rejectCrossOrigin,
  attachAttendeeUsers,
  attachCheckIns,
} from "@/lib/db";
import { authorizeWorkspace } from "@/lib/workspace";
import {
  guestAnalysisLimitReached,
  guestLimitError,
} from "@/lib/guest-usage";
import { GUEST_ANALYSIS_LIMIT } from "@/lib/guest-limits";
import { isPastEvent } from "@/lib/event-format";
import {
  AnalysisError,
  buildEventMetrics,
  writeEventAnalysis,
  type EventAnalysisResult,
  type SavedEventAnalysis,
} from "@/lib/event-analysis";

type Context = { params: Promise<{ eventId: string }> };

// Two 40-second attempts at the model (see requestJson)
export const maxDuration = 90;

/**
 * /events/:eventId/analysis
 * - GET -> { analysis }: the saved AI analysis, or null
 * - POST -> analyses a completed event, saves and returns { analysis }
 * Owning workspace only. The model gets grouped counts, never attendees.
 */

function toResponse(row: {
  model: string;
  result: unknown;
  generatedAt: Date;
}): SavedEventAnalysis {
  return {
    ...(row.result as EventAnalysisResult),
    model: row.model,
    generatedAt: row.generatedAt.toISOString(),
  };
}

export async function GET(request: Request, { params }: Context) {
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

    const saved = await prisma.eventAnalysis.findUnique({ where: { eventId } });
    return NextResponse.json({ analysis: saved ? toResponse(saved) : null });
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

    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
    });
    if (!event) return jsonError("Event not found.", 404);
    if (!isPastEvent(event))
      return jsonError("Only completed events can be analyzed.", 409);
    // Checked before the model is called, so a refused guest costs nothing
    if (await guestAnalysisLimitReached(organizationId, eventId))
      return guestLimitError(
        `Guests can analyze ${GUEST_ANALYSIS_LIMIT} events. Sign up or log in to analyze more.`,
      );

    const attendees = await attachAttendeeUsers(
      prisma,
      await attachCheckIns(
        prisma,
        await prisma.attendee.findMany({ where: { eventId } }),
      ),
    );
    const metrics = buildEventMetrics(event, attendees);

    let written: Awaited<ReturnType<typeof writeEventAnalysis>>;
    try {
      written = await writeEventAnalysis(metrics);
    } catch (error) {
      if (error instanceof AnalysisError)
        return jsonError(error.message, error.status);
      throw error;
    }

    const result: EventAnalysisResult = {
      metrics,
      sections: written.sections,
    };
    const generatedAt = new Date();
    const saved = await prisma.eventAnalysis.upsert({
      where: { eventId },
      create: { eventId, model: written.model, result, generatedAt },
      update: { model: written.model, result, generatedAt },
    });
    return NextResponse.json({ analysis: toResponse(saved) });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
