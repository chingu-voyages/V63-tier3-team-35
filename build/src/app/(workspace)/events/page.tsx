"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { buttonVariants } from "@/components/ui/button";
import { isPastEvent } from "@/lib/event-format";
import { EventCompare } from "@/components/events/EventCompare";
import { useEvents } from "./hooks/useEvents";
import { EventList } from "./components/EventList";

export type { EventRow } from "./types";

type Tab = "upcoming" | "past";

const tabClass =
  "-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-xs font-bold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset data-[active]:border-primary data-[active]:text-foreground";
const viewButton =
  "rounded-[5px] px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:bg-card aria-pressed:font-bold aria-pressed:text-foreground aria-pressed:shadow-sm";

function EmptyTab({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-4 rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
      {children}
    </p>
  );
}

export default function EventsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Check mode of access; guest | authenticated
  const accessMode = searchParams.get("mode");
  const { events, dataSetType, organizationId } = useEvents(accessMode);
  const [pastView, setPastView] = useState<"list" | "compare">("list");

  // The tab lives in the URL so going back from an event returns to it
  const tab: Tab = searchParams.get("tab") === "past" ? "past" : "upcoming";
  function selectTab(next: Tab) {
    const params = new URLSearchParams(searchParams);
    if (next === "upcoming") params.delete("tab");
    else params.set("tab", next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  // Events are shown to signed-in users and to guests with the sample dataset
  const canShowEvents =
    !accessMode || (accessMode === "guest" && dataSetType === "sample");
  const visible = canShowEvents ? events : [];

  const upcomingEvents = visible.filter((event) => !isPastEvent(event));
  // Most recent first: the event you just ran is the one you want to open
  const pastEvents = visible.filter(isPastEvent).reverse();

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

      <Tabs.Root
        value={tab}
        onValueChange={(value) => selectTab(value as Tab)}
        className="mt-6"
      >
        <Tabs.List className="flex gap-1 border-b border-border">
          <Tabs.Tab value="upcoming" className={tabClass}>
            Upcoming
            <span className="font-normal tabular-nums">
              {upcomingEvents.length}
            </span>
          </Tabs.Tab>
          <Tabs.Tab value="past" className={tabClass}>
            Past
            <span className="font-normal tabular-nums">{pastEvents.length}</span>
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="upcoming" className="outline-none">
          {upcomingEvents.length === 0 ? (
            <EmptyTab>
              No upcoming events.{" "}
              <Link
                href="/events/new"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Create one
              </Link>
            </EmptyTab>
          ) : (
            <EventList title="Upcoming" events={upcomingEvents} />
          )}
        </Tabs.Panel>

        <Tabs.Panel value="past" className="outline-none">
          {pastEvents.length === 0 ? (
            <EmptyTab>
              No past events yet. Events move here once their date has passed.
            </EmptyTab>
          ) : (
            <>
              <div
                role="group"
                aria-label="Past events view"
                className="mt-4 inline-flex gap-0.5 rounded-md bg-muted p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={pastView === "list"}
                  onClick={() => setPastView("list")}
                  className={viewButton}
                >
                  List
                </button>
                <button
                  type="button"
                  aria-pressed={pastView === "compare"}
                  onClick={() => setPastView("compare")}
                  className={viewButton}
                >
                  Compare
                </button>
              </div>
              {pastView === "list" ? (
                <EventList
                  title="Past"
                  events={pastEvents}
                  organizationId={organizationId}
                />
              ) : (
                <EventCompare
                  events={pastEvents}
                  organizationId={organizationId}
                />
              )}
            </>
          )}
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  );
}
