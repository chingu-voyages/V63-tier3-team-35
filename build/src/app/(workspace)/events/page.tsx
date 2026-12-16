"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  eventTypeLabel,
  formatEventDate,
  isPastEvent,
} from "@/lib/event-format";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { currentDeviceUniqueId } from "@/lib/auth/ui";
import { EventCompare } from "@/components/events/EventCompare";

export type EventRow = {
  id: string;
  name: string;
  eventType: string;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  location: string;
  expectedAttendance?: number;
  targetAttendance: number;
  expectedFounders?: number | null;
  expectedInvestors?: number | null;
  expectedMentors?: number | null;
  expectedStudents?: number | null;
  expectedOthers?: number | null;
  status: string;
  isPublic: boolean;
  registrationUrl: string | null;
  ticketPrice: number | null;
  currency: string | null;
  _count: { attendees: number };
};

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

function EventList({ events }: { events: EventRow[] }) {
  return (
    <section className="mt-4">
      <Card className="gap-0 py-0">
        <ul className="divide-y divide-border">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/events/${event.id}`}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      {event.name}
                    </span>
                    <Badge variant="secondary">
                      {eventTypeLabel(event.eventType)}
                    </Badge>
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
                    {formatEventDate(event.date)}, {event.startTime}–
                    {event.endTime} · {event.location}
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
          ))}
        </ul>
      </Card>
    </section>
  );
}

export default function EventsPage() {
  // Check mode of access; guest | authenticated
  const accessMode = useSearchParams().get("mode");
  const [dataSetType, setdataSetType] = useState<"sample" | "empty" | null>(
    null,
  );
  const [events, setEvents] = useState<EventRow[]>([]);
  // The workspace id: attendance figures in Compare are limited to its events
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [pastView, setPastView] = useState<"list" | "compare">("list");

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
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

  async function fetchEvents(associationId: string | null) {
    try {
      if (associationId) {
        const res = await fetch(
          `/api/events?orgId=${associationId}&isPub=true`,
        );
        const data = await res.json();
        if (data && Array.isArray(data.events)) {
          setEvents(data.events);
        } else {
          throw new Error("Invalid response data");
        }
      } else {
        const res = await fetch(`/api/events`);
        const data = await res.json();
        if (data && Array.isArray(data.events)) {
          setEvents(data.events);
        } else {
          throw new Error("Invalid response data");
        }
      }
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  }

  useEffect(() => {
    // if mode is guest, check kind of dataset selected; sample | empty
    //     --> empty set shows a ui that its empty set, and a button to create a new event
    //     --> sample set seeks the currentUserDeviceId[using fingerprintJS]; use that id to check if any sets were created by user in DB
    //          --> still on sample set, if no sets were created by user, show the buttons; create new event & load sample data [fetching all event data marked as public]
    //

    async function checkUserDeviceId() {
      return await currentDeviceUniqueId();
    }

    if (accessMode === "guest") {
      const guestAccessData = localStorage.getItem("guestOrganizer");
      if (guestAccessData) {
        const { dataset } = JSON.parse(guestAccessData);
        if (dataset === "empty") {
          setdataSetType("empty");
        } else if (dataset === "sample") {
          setdataSetType("sample");

          checkUserDeviceId().then((deviceId) => {
            if (deviceId && deviceId !== "unknown-device-id") {
              // fetch all events created by this deviceId
              setOrganizationId(deviceId);
              fetchEvents(deviceId);
            }
          });
        }
      }
    } else {
      // No ?mode=guest doesn't mean there's no workspace: this browser's
      // device id may already own events from an earlier visit, so look
      // those up first and only fall back to the org-less (public) fetch
      // when there's genuinely no device id to key off.
      checkUserDeviceId().then((deviceId) => {
        if (deviceId && deviceId !== "unknown-device-id") {
          setOrganizationId(deviceId);
          fetchEvents(deviceId);
        } else {
          fetchEvents(null);
        }
      });
    }
  }, [accessMode]);

  const upcoming = events.filter((event) => !isPastEvent(event));
  // Most recent first: the event you just ran is the one you want to open
  const past = events.filter(isPastEvent).reverse();

  function dataRendered({ expired }: { expired: boolean }) {
    if (accessMode === "guest" && dataSetType === "sample" && expired) {
      return past;
    } else if (accessMode === "guest" && dataSetType === "sample" && !expired) {
      return upcoming;
    } else if (accessMode === "guest" && dataSetType === "empty") {
      return [];
    } else if (!accessMode) {
      if (expired) {
        return past;
      } else {
        return upcoming;
      }
    } else {
      return [];
    }
  }

  const upcomingEvents = dataRendered({ expired: false });
  const pastEvents = dataRendered({ expired: true });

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
            <EventList events={upcomingEvents} />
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
                <EventList events={pastEvents} />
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
