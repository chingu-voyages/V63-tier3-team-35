"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dangerText } from "@/components/events/EventFormFields";
import { AttendeeFields } from "@/components/events/AttendeeFormFields";
import { currentDeviceUniqueId } from "@/lib/auth/ui";
import {
  createAttendee,
  type AttendeeState,
} from "@/app/(workspace)/events/[id]/attendees/actions";

type FormProps = {
  eventId: string;
  organizationId: string;
  onAddAnother: () => void;
};

function Form({ eventId, organizationId, onAddAnother }: FormProps) {
  const [state, formAction, pending] = useActionState<AttendeeState, FormData>(
    createAttendee.bind(null, eventId, organizationId),
    {},
  );
  const values = state.values ?? {};
  const errors = state.fieldErrors ?? {};

  // Saved: show the generated registration ID before moving on
  if (state.success)
    return (
      <Card role="status" className="mt-6 flex flex-col items-start gap-3 p-6">
        <p className="text-sm font-bold text-foreground">
          {state.attendeeName} is registered.
        </p>
        <div>
          <p className="text-xs text-muted-foreground">Registration ID</p>
          <p className="font-mono text-lg font-bold text-foreground">
            {state.registrationId}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="lg"
            className="h-10 px-5 text-xs"
            onClick={onAddAnother}
          >
            Add another
          </Button>
          {state.attendeeId && (
            <Link
              href={`/events/${eventId}/attendees/${state.attendeeId}/edit`}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "h-10 px-5 text-xs",
              })}
            >
              Edit attendee
            </Link>
          )}
          <Link
            href={`/events/${eventId}`}
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "h-10 px-5 text-xs",
            })}
          >
            Back to event
          </Link>
        </div>
      </Card>
    );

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

      <AttendeeFields values={values} errors={errors} />

      <p className="text-xs text-muted-foreground sm:col-span-6">
        A registration ID is generated when you save.
      </p>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5 sm:col-span-6">
        <Button
          type="submit"
          size="lg"
          disabled={pending || !organizationId}
          className="h-10 px-5 text-xs"
        >
          {pending ? "Adding…" : "Add attendee"}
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

const AddAttendeeForm = ({ eventId }: { eventId: string }) => {
  const [organizationId, setOrganizationId] = useState("");
  // Changing the key remounts Form, which is what clears it for the next
  // attendee after "Add another"
  const [formKey, setFormKey] = useState(0);

  // The workspace id lives in the browser, so it arrives after first render
  useEffect(() => {
    currentDeviceUniqueId().then(setOrganizationId);
  }, []);

  return (
    <Form
      key={formKey}
      eventId={eventId}
      organizationId={organizationId}
      onAddAnother={() => setFormKey((key) => key + 1)}
    />
  );
};

export default AddAttendeeForm;
