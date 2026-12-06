"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { dangerText } from "@/components/events/EventFormFields";
import {
  ATTENDEE_ROLE_LABELS,
  type AttendeeRecord,
} from "@/app/(workspace)/events/[id]/attendees/actions";

type Props = { eventId: string; organizationId: string };

/** The event's registration list, with each attendee's ID and an edit link */
export function AttendeeList({ eventId, organizationId }: Props) {
  const [attendees, setAttendees] = useState<AttendeeRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!organizationId) return;
    let cancelled = false;
    fetch(
      `/api/events/${eventId}/attendees?orgId=${encodeURIComponent(organizationId)}`,
    )
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled) setAttendees(data.attendees ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, organizationId]);

  if (failed)
    return (
      <p role="alert" className={`mt-3 text-xs font-medium ${dangerText}`}>
        We couldn&apos;t load the attendee list. Reload the page to try again.
      </p>
    );
  if (!attendees)
    return (
      <p className="mt-3 text-xs text-muted-foreground">Loading attendees…</p>
    );
  if (!attendees.length)
    return (
      <p className="mt-3 text-xs text-muted-foreground">
        No one is registered yet. Add your first attendee to start the list.
      </p>
    );

  return (
    <ul className="mt-3 divide-y divide-border rounded-md border border-border">
      {attendees.map((attendee) => {
        const role =
          ATTENDEE_ROLE_LABELS[
            attendee.attendeeRole as keyof typeof ATTENDEE_ROLE_LABELS
          ];
        const details = [attendee.user?.email, attendee.user?.city, role]
          .filter(Boolean)
          .join(" · ");
        return (
          <li
            key={attendee.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">
                {attendee.user?.fullName ?? "Unknown attendee"}
              </p>
              {details && (
                <p className="truncate text-xs text-muted-foreground">
                  {details}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-muted-foreground">
                {attendee.registrationId}
              </span>
              <Link
                href={`/events/${eventId}/attendees/${attendee.id}/edit`}
                aria-label={`Edit ${attendee.user?.fullName ?? "attendee"}`}
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                Edit
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
