// view event details, including registration link if public or owned by workspace
// route: /events/:id
"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  eventTypeLabel,
  formatEventDate,
  formatTicketPrice,
  isPastEvent,
} from "@/lib/event-format";
import { currentDeviceUniqueId } from "@/lib/auth/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EditEventModal } from "@/components/events/EditEventModal";
import { AttendeeList } from "@/components/events/AttendeeList";
import { EventAnalysis } from "@/components/events/EventAnalysis";
// Relative, same as NewEventForm's import — adjust only if this file moves
import { updateEvent } from "../actions";

type Status = "loading" | "ready" | "not-found" | "error";

/** The workspace's own event, or anyone's public one; a 404 or any other
 *  failure is reported rather than swallowed, so the page can tell the
 *  three cases apart. */
async function fetchEvent(eventId: string, organizationId: string) {
  try {
    const res = await fetch(`/api/events/${eventId}?orgId=${organizationId}`);
    if (res.status === 404) return { status: "not-found" as const };
    if (!res.ok) return { status: "error" as const };
    const data = await res.json();
    return data.event
      ? { status: "ready" as const, event: data.event }
      : { status: "not-found" as const };
  } catch (error) {
    console.error("Error fetching event:", error);
    return { status: "error" as const };
  }
}

function EventSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl animate-pulse px-4 py-8 sm:px-6">
      <div className="h-3 w-20 rounded bg-muted" />
      <div className="mt-4 h-7 w-2/3 rounded bg-muted" />
      <div className="mt-3 h-3 w-1/3 rounded bg-muted" />
      <Card className="mt-6 p-4">
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i}>
              <div className="h-2.5 w-16 rounded bg-muted" />
              <div className="mt-2 h-3.5 w-24 rounded bg-muted" />
            </div>
          ))}
        </div>
      </Card>
      <div className="mt-6 space-y-2">
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-5/6 rounded bg-muted" />
      </div>
    </div>
  );
}

function EventError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/events"
        className="text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        ← All events
      </Link>
      <Card className="mt-6 flex flex-col items-start gap-3 p-6">
        <p className="text-sm font-bold text-foreground">
          We couldn't load this event.
        </p>
        <p className="text-xs text-muted-foreground">
          Something went wrong talking to the server. Check your connection and
          try again.
        </p>
        <Button
          type="button"
          size="sm"
          className="h-8 px-3 text-xs"
          onClick={onRetry}
        >
          Try again
        </Button>
      </Card>
    </div>
  );
}

function EventNotFound() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/events"
        className="text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        ← All events
      </Link>
      <Card className="mt-6 flex flex-col items-start gap-3 p-6">
        <p className="text-sm font-bold text-foreground">Event not found.</p>
        <p className="text-xs text-muted-foreground">
          It may have been removed, or it's private to a workspace that isn't
          yours.
        </p>
        <Link
          href="/events"
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to all events
        </Link>
      </Card>
    </div>
  );
}

export default function EventDetailsPage() {
  const { id } = useParams() as { id: string };
  const [event, setEvent] = useState<any>(null);
  const [organizationId, setOrganizationId] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [editOpen, setEditOpen] = useState(false);
  // Ending is asked twice: there is no way to reopen an event afterwards
  const [endState, setEndState] = useState<
    "idle" | "confirming" | "saving" | "failed"
  >("idle");
  // Starts from the event's own count so the figure is there on first paint,
  // then follows the attendee list as people are checked in or undone
  const [checkedInCount, setCheckedInCount] = useState<number | null>(null);

  // Keeps `status` at "loading" only for the very first fetch; a refresh
  // after saving an edit re-fetches quietly and just swaps the data in,
  // unless it actually fails or the event has disappeared since
  const load = useCallback(
    async (showLoading: boolean) => {
      if (showLoading) setStatus("loading");
      const orgId = organizationId || (await currentDeviceUniqueId());
      if (!organizationId) setOrganizationId(orgId);
      const result = await fetchEvent(id, orgId);
      if (result.status === "ready") {
        setEvent(result.event);
        setCheckedInCount(result.event.checkedInCount ?? null);
      }
      setStatus(result.status);
    },
    [id, organizationId],
  );

  const endEvent = async () => {
    setEndState("saving");
    try {
      const res = await fetch(`/api/events/${id}?orgId=${organizationId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED" }),
      });
      if (!res.ok) return setEndState("failed");
      await load(false);
      setEndState("idle");
    } catch (error) {
      console.error("Error ending event:", error);
      setEndState("failed");
    }
  };

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const timezones = useMemo(
    () =>
      typeof Intl.supportedValuesOf === "function"
        ? Intl.supportedValuesOf("timeZone")
        : [Intl.DateTimeFormat().resolvedOptions().timeZone],
    [],
  );

  if (status === "loading") return <EventSkeleton />;
  if (status === "error") return <EventError onRetry={() => load(true)} />;
  if (status === "not-found") return <EventNotFound />;

  // Stored links are validated on create; never render any other scheme
  const registrationUrl =
    event?.registrationUrl && /^https?:\/\//i.test(event.registrationUrl)
      ? event.registrationUrl
      : null;

  // Public events from other workspaces come back with their owner's
  // organizationId too, so only an exact match means "ours to edit"
  const canEdit =
    Boolean(organizationId) && event?.organizationId === organizationId;

  const facts = [
    { label: "Type", value: eventTypeLabel(event?.eventType ?? "") },
    { label: "Location", value: event?.location },
    {
      label: "Registered",
      value:
        event?.targetAttendance > 0
          ? `${event?._count.attendees} of ${event?.targetAttendance} target`
          : String(event?._count.attendees),
    },
    // Only the owning workspace is sent a count, so others never see this
    ...(canEdit && checkedInCount !== null
      ? [
          {
            label: "Checked in",
            value: `${checkedInCount} of ${event?._count.attendees} registered`,
          },
        ]
      : []),
    { label: "Expected attendance", value: String(event?.expectedAttendance) },
    {
      label: "Tickets",
      value: formatTicketPrice(event?.ticketPrice, event?.currency),
    },
    {
      label: "Visibility",
      value: event?.isPublic ? "Public" : "Workspace only",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/events"
        className="text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        ← All events
      </Link>

      <div className="mt-2 flex items-start justify-between gap-4">
        <h1 className="text-2xl leading-tight font-black tracking-tight text-foreground">
          {event?.name}
        </h1>
        {canEdit && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {endState === "confirming" || endState === "saving" ? (
              <>
                <span className="text-xs text-muted-foreground">
                  End this event?
                </span>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  disabled={endState === "saving"}
                  onClick={endEvent}
                >
                  {endState === "saving" ? "Ending…" : "Yes, end it"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  disabled={endState === "saving"}
                  onClick={() => setEndState("idle")}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <>
                {!isPastEvent(event) && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="h-8 px-3 text-xs"
                    onClick={() => setEndState("confirming")}
                  >
                    End event
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  onClick={() => setEditOpen(true)}
                >
                  Edit event
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {endState === "failed" && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          We couldn&apos;t end the event. Please try again.
        </p>
      )}

      <p className="mt-2 text-xs text-muted-foreground">
        {formatEventDate(event?.date)}, {event?.startTime}–{event?.endTime} (
        {event?.timezone?.replaceAll("_", " ")})
      </p>

      <Card className="mt-6 p-4">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="text-sm font-bold text-foreground">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <p className="mt-6 text-sm whitespace-pre-line text-foreground">
        {event?.description}
      </p>

      {registrationUrl && (
        <p className="mt-6">
          <a
            href={registrationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium break-all text-primary underline-offset-4 hover:underline"
          >
            {registrationUrl}
          </a>
        </p>
      )}

      {/* Completed events only, and only for the workspace that ran them */}
      {canEdit && isPastEvent(event) && (
        <EventAnalysis eventId={id} organizationId={organizationId} />
      )}

      {canEdit && (
        <section className="mt-8 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-sm leading-tight font-black text-foreground">
              Attendees
              <span className="ml-2 font-normal text-muted-foreground">
                {event?._count.attendees} registered
              </span>
            </h2>
            <Link
              href={`/events/${id}/attendees/new`}
              className={buttonVariants({
                size: "sm",
                className: "h-8 shrink-0 px-3 text-xs",
              })}
            >
              Add attendee
            </Link>
          </div>
          <AttendeeList
            eventId={id}
            organizationId={organizationId}
            onCheckedInCountChange={setCheckedInCount}
          />
        </section>
      )}

      {canEdit && (
        <EditEventModal
          event={event}
          action={updateEvent.bind(null, event.id, organizationId)}
          timezones={timezones}
          open={editOpen}
          onOpenChange={setEditOpen}
          onSaved={() => load(false)}
        />
      )}
    </div>
  );
}
