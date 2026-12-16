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
    <section className="mt-8">
      <h2 className="text-xs font-bold text-muted-foreground">
        {title} ({events.length})
      </h2>

      <ul className="mt-2 flex flex-col gap-2">
        {events.map((event) => (
          <Item key={event.id} event={event} />
        ))}
      </ul>
    </section>
  );
};
