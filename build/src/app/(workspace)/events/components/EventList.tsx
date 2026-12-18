import type { EventRow } from "../types";
import { PastEventItem } from "./PastEventItem";
import { UpcomingEventItem } from "./UpcomingEventItem";

export const EventList = ({
  title,
  events,
  organizationId = null,
}: {
  title: "Upcoming" | "Past";
  events: EventRow[];
  /** The current workspace: only its own past events can be analyzed */
  organizationId?: string | null;
}) => {
  if (events.length === 0) return null;

  return (
    <section className="mt-4" aria-label={`${title} events`}>
      <ul className="flex flex-col gap-2">
        {events.map((event) =>
          title === "Past" ? (
            <PastEventItem
              key={event.id}
              event={event}
              organizationId={organizationId}
            />
          ) : (
            <UpcomingEventItem key={event.id} event={event} />
          ),
        )}
      </ul>
    </section>
  );
};
