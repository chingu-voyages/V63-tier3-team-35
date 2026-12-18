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
import { isPastEvent } from "@/lib/event-format";
import {
  AnalysisError,
  buildEventMetrics,
  writeEventAnalysis,
  type EventAnalysisResult,
  type SavedEventAnalysis,
} from "@/lib/event-analysis";

type Context = { params: Promise<{ eventId: string }> };

// Up to three 25-second attempts at the model (see writeEventAnalysis)
export const maxDuration = 90;

/**
 * /events/:eventId/analysis
 *
 *  - GET  ?orgId=<id>  -> { analysis }: the saved AI analysis, or null when
 *                         the event has not been analysed yet
 *  - POST ?orgId=<id>  -> analyses a completed event, saves the result with
 *                         the event (replacing any earlier one) and returns
 *                         it as { analysis }
 *
 * Both are limited to the workspace that owns the event. The model is sent
 * grouped counts only, never individual attendees (see lib/event-analysis).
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
    const organizationId = new URL(request.url).searchParams.get("orgId");
    if (!organizationId) return jsonError("Sign in to view the analysis.", 401);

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
    const organizationId = new URL(request.url).searchParams.get("orgId");
    if (!organizationId) return jsonError("Sign in to analyze events.", 401);

    const event = await prisma.event.findFirst({
      where: { id: eventId, organizationId },
    });
    if (!event) return jsonError("Event not found.", 404);
    if (!isPastEvent(event))
      return jsonError("Only completed events can be analyzed.", 409);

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
