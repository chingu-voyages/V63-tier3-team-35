"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { isPastEvent } from "@/lib/event-format";
import { useEvents } from "./hooks/useEvents";
import { EventList } from "./components/EventList";

export type { EventRow } from "./types";

export default function EventsPage() {
  // Check mode of access; guest | authenticated
  const accessMode = useSearchParams().get("mode");
  const { events, dataSetType } = useEvents(accessMode);

  // Events are shown to signed-in users and to guests with the sample dataset
  const canShowEvents =
    !accessMode || (accessMode === "guest" && dataSetType === "sample");
  const visible = canShowEvents ? events : [];

  const upcoming = visible.filter((event) => !isPastEvent(event));
  // Most recent first: the event you just ran is the one you want to open
  const past = visible.filter(isPastEvent).reverse();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl leading-tight font-black tracking-tight text-foreground">
          Events
        </h1>
        <Link
          href="/events/new"
          className={buttonVariants({
            size: "lg",
            className: "h-9 px-4 text-xs",
          })}
        >
          New event
        </Link>
      </div>

      <EventList title="Upcoming" events={upcoming} />
      <EventList title="Past" events={past} />
    </div>
  );
}
