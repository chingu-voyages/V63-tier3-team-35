import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import {
  eventTypeLabel,
  formatEventDate,
  isPastEvent,
} from "@/lib/event-format";
import { getCurrentOrganizationId } from "@/lib/workspace";

export const metadata: Metadata = { title: "Events · Eventrix" };

// Every render here depends on the visitor's session, so there is nothing to
// prerender: block on the server and keep real redirects and 404 statuses
export const instant = false;

type EventRow = {
  id: string;
  name: string;
  eventType: string;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  location: string;
  targetAttendance: number;
  status: string;
  isPublic: boolean;
  _count: { attendees: number };
};

function EventList({ title, events }: { title: string; events: EventRow[] }) {
  if (events.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xs font-bold text-muted-foreground">
        {title} ({events.length})
      </h2>
      <Card className="mt-2 gap-0 py-0">
        <ul className="divide-y divide-border">
        {events.map((event) => (
          <li key={event.id}>
            <Link
              href={`/events/${event.id}`}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-foreground">{event.name}</span>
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
                {event.targetAttendance > 0 && ` / ${event.targetAttendance}`} registered
              </p>
            </Link>
          </li>
        ))}
        </ul>
      </Card>
    </section>
  );
}

export default async function EventsPage() {
  const organizationId = await getCurrentOrganizationId();
  const events: EventRow[] = organizationId
    ? await prisma.event.findMany({
        where: { organizationId },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        include: { _count: { select: { attendees: true } } },
      })
    : [];

  // redirect() throws, so it must stay outside any try/catch
  if (events.length === 0) redirect("/events/new");

  const upcoming = events.filter((event) => !isPastEvent(event));
  // Most recent first: the event you just ran is the one you want to open
  const past = events.filter(isPastEvent).reverse();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl leading-tight font-black tracking-tight text-foreground">Events</h1>
        <Link
          href="/events/new"
          className={buttonVariants({ size: "lg", className: "h-9 px-4 text-xs" })}
        >
          New event
        </Link>
      </div>

      <EventList title="Upcoming" events={upcoming} />
      <EventList title="Past" events={past} />
    </div>
  );
}
