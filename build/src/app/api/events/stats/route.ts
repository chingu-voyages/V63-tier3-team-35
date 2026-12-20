import { NextResponse } from "next/server";
import {
  prisma,
  databaseUnavailable,
  handleDatabaseError,
  attachCheckIns,
} from "@/lib/db";
import { isPastEvent } from "@/lib/event-format";
import { authorizeWorkspace } from "@/lib/workspace";

type Tally = { registered: number; checkedIn: number };

/**
 * /events/stats
 * - GET -> turnout for each past event of the current workspace, keyed by
 *   event id: { registered, checkedIn, byRole, bySource }
 * `byRole` / `bySource` map a role / source code (or "UNKNOWN") to {
 * registered, checkedIn }. Other workspaces' public events are left out.
 */
export async function GET() {
  const unavailable = databaseUnavailable();
  if (unavailable) return unavailable;
  try {
    const organizationId = await authorizeWorkspace();
    if (organizationId instanceof Response) return organizationId;

    const events = await prisma.event.findMany({
      where: { organizationId },
      select: { id: true, date: true, timezone: true, status: true },
    });
    const eventIds = events.filter(isPastEvent).map((event) => event.id);

    const stats: Record<
      string,
      Tally & {
        byRole: Record<string, Tally>;
        bySource: Record<string, Tally>;
      }
    > = Object.fromEntries(
      eventIds.map((id) => [
        id,
        { registered: 0, checkedIn: 0, byRole: {}, bySource: {} },
      ]),
    );

    const attendees = eventIds.length
      ? await attachCheckIns(
          prisma,
          await prisma.attendee.findMany({
            where: { eventId: { in: eventIds } },
          }),
        )
      : [];

    const add = (tally: Record<string, Tally>, key: string, here: boolean) => {
      const entry = (tally[key] ??= { registered: 0, checkedIn: 0 });
      entry.registered += 1;
      if (here) entry.checkedIn += 1;
    };
    for (const attendee of attendees) {
      const event = stats[attendee.eventId];
      if (!event) continue;
      const here = Boolean(attendee.checkIn);
      event.registered += 1;
      if (here) event.checkedIn += 1;
      add(event.byRole, attendee.attendeeRole ?? "UNKNOWN", here);
      add(event.bySource, attendee.promoSourceCode ?? "UNKNOWN", here);
    }

    return NextResponse.json({ stats });
  } catch (error) {
    return handleDatabaseError(error);
  }
}
