import type { EventRow } from "../types";
import { PastEventItem } from "./PastEventItem";
import { UpcomingEventItem } from "./UpcomingEventItem";

export const EventList = ({
  title,
  events,
}: {
  title: "Upcoming" | "Past";
  events: EventRow[];
}) => {
  if (events.length === 0) return null;

  const Item = title === "Past" ? PastEventItem : UpcomingEventItem;

  return (
    <section className="mt-4" aria-label={`${title} events`}>
      <ul className="flex flex-col gap-2">
        {events.map((event) => (
          <Item key={event.id} event={event} />
        ))}
      </ul>
    </section>
  );
};
