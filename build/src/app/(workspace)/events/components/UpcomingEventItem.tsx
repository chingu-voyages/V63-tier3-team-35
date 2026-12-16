import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { eventTypeLabel, formatEventDate } from "@/lib/event-format";
import type { EventRow } from "../types";

export const UpcomingEventItem = ({ event }: { event: EventRow }) => {
  return (
    <li className="rounded-md border border-border">
      <Link
        href={`/events/${event.id}`}
        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-foreground">
              {event.name}
            </span>
            <Badge variant="secondary">{eventTypeLabel(event.eventType)}</Badge>
            {event.isPublic && (
              <Badge
                variant="outline"
                className="border-primary/30 bg-primary/10 text-primary"
              >
                Public
              </Badge>
            )}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatEventDate(event.date)}, {event.startTime}–{event.endTime} ·{" "}
            {event.location}
          </p>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          <span className="font-bold text-foreground">
            {event._count.attendees}
          </span>
          {event.targetAttendance > 0 && ` / ${event.targetAttendance}`}{" "}
          registered
        </p>
      </Link>
    </li>
  );
};
