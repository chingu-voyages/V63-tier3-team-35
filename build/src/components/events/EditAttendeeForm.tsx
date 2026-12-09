"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { dangerText } from "@/components/events/EventFormFields";
import { AttendeeFields } from "@/components/events/AttendeeFormFields";
import { currentDeviceUniqueId } from "@/lib/auth/ui";
import {
  updateAttendee,
  type AttendeeRecord,
  type AttendeeState,
} from "@/app/(workspace)/events/[id]/attendees/actions";

function toFormValues(attendee: AttendeeRecord): Record<string, string> {
  return {
    fullName: attendee.user?.fullName ?? "",
    email: attendee.user?.email ?? "",
    city: attendee.user?.city ?? "",
    company: attendee.user?.company ?? "",
    age: attendee.user?.age != null ? String(attendee.user.age) : "",
    gender: attendee.user?.gender ?? "",
    attendeeRole: attendee.attendeeRole ?? "",
    promoSourceCode: attendee.promoSourceCode ?? "",
    promoSourceOther: attendee.promoSourceOther ?? "",
  };
}

type FormProps = {
  eventId: string;
  organizationId: string;
  attendee: AttendeeRecord;
};

function Form({ eventId, organizationId, attendee }: FormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<AttendeeState, FormData>(
    updateAttendee.bind(null, eventId, attendee.id, organizationId),
    { values: toFormValues(attendee) },
  );
  const values = state.values ?? toFormValues(attendee);
  const errors = state.fieldErrors ?? {};

  // The event page re-fetches its attendee list when it mounts
  useEffect(() => {
    if (state.success) router.push(`/events/${eventId}`);
  }, [state.success, eventId, router]);

  return (
    <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-6">
      {state.message && (
        <p
          role="alert"
          className={`rounded-md border border-destructive/40 bg-[hsl(var(--vt-danger-surface))] px-3 py-2 text-xs font-medium sm:col-span-6 ${dangerText}`}
        >
          {state.message}
        </p>
      )}

      <div className="sm:col-span-6">
        <p className="text-xs text-muted-foreground">Registration ID</p>
        <p className="font-mono text-sm font-bold text-foreground">
          {attendee.registrationId}
        </p>
      </div>

      <AttendeeFields values={values} errors={errors} />

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5 sm:col-span-6">
        <Button
          type="submit"
          size="lg"
          disabled={pending || state.success}
          className="h-10 px-5 text-xs"
        >
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Link
          href={`/events/${eventId}`}
          className={buttonVariants({
            variant: "outline",
            size: "lg",
            className: "h-10 px-5 text-xs",
          })}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

type Props = { eventId: string; attendeeId: string };

type Loaded =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error" }
  | { status: "ready"; organizationId: string; attendee: AttendeeRecord };

const EditAttendeeForm = ({ eventId, attendeeId }: Props) => {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const organizationId = await currentDeviceUniqueId();
        const response = await fetch(
          `/api/events/${eventId}/attendees/${attendeeId}?orgId=${encodeURIComponent(organizationId)}`,
        );
        if (cancelled) return;
        if (response.status === 404) return setLoaded({ status: "not-found" });
        if (!response.ok) return setLoaded({ status: "error" });
        const { attendee } = await response.json();
        if (!cancelled) setLoaded({ status: "ready", organizationId, attendee });
      } catch (error) {
        console.error("Error fetching attendee:", error);
        if (!cancelled) setLoaded({ status: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, attendeeId]);

  if (loaded.status === "loading")
    return (
      <p className="mt-6 text-xs text-muted-foreground">Loading attendee…</p>
    );
  if (loaded.status === "not-found")
    return (
      <p role="alert" className="mt-6 text-sm text-foreground">
        Attendee not found. They may have been removed, or the event belongs to
        another workspace.
      </p>
    );
  if (loaded.status === "error")
    return (
      <p role="alert" className={`mt-6 text-sm font-medium ${dangerText}`}>
        We couldn&apos;t load this attendee. Check your connection and reload
        the page.
      </p>
    );

  return (
    <Form
      eventId={eventId}
      organizationId={loaded.organizationId}
      attendee={loaded.attendee}
    />
  );
};

export default EditAttendeeForm;
