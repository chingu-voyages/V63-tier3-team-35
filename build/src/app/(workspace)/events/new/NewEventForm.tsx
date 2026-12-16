"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EventFields, dangerText } from "@/components/events/EventFormFields";
import { createEvent, type NewEventState } from "../actions";

type Props = {
  /** IANA names, computed on the server so both renders agree */
  timezones: string[];
  /** Hide the way back when there is no list to go back to */
  showCancel: boolean;
};

export function NewEventForm({ timezones, showCancel }: Props) {
  const [state, formAction, pending] = useActionState<NewEventState, FormData>(
    createEvent,
    {},
  );
  const values = state.values ?? {};
  const errors = state.fieldErrors ?? {};
  const timezoneRef = useRef<HTMLSelectElement>(null);

  // Start from the organiser's own timezone rather than UTC
  useEffect(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezoneRef.current && timezones.includes(local))
      timezoneRef.current.value = local;
  }, [timezones]);

  const submit = (formData: FormData) => {
    // A first event starts the guest workspace; name it after the
    // organisation entered on the home page when there is one
    try {
      const guest = JSON.parse(localStorage.getItem("guestOrganizer") ?? "{}");
      if (typeof guest.organization === "string")
        formData.set("workspaceName", guest.organization);
    } catch {
      // No stored guest details: the server falls back to a default name
    }
    formAction(formData);
  };

  return (
    <form action={submit} className="mt-6 space-y-6">
      {state.message && (
        <p
          role="alert"
          className={`rounded-md border border-destructive/40 bg-[hsl(var(--vt-danger-surface))] px-3 py-2 text-xs font-medium ${dangerText}`}
        >
          {state.message}
        </p>
      )}

      <EventFields
        values={values}
        errors={errors}
        timezones={timezones}
        timezoneRef={timezoneRef}
      />

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button type="submit" size="lg" disabled={pending} className="h-10 px-5 text-xs">
          {pending ? "Creating…" : "Create event"}
        </Button>
        {showCancel && (
          <Link
            href="/events"
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "h-10 px-5 text-xs",
            })}
          >
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
