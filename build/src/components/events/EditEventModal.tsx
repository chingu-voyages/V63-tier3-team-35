"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EventFields, dangerText } from "@/components/events/EventFormFields";
import { CURRENCIES, EXPECTED_ROLE_FIELDS } from "@/lib/event-format";

// Shaped to match actions.ts's NewEventState, inlined so this component
// has no path dependency on where actions.ts lives in your route tree
type NewEventState = {
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  success?: boolean;
};

type Props = {
  event: any;
  /**
   * The bound server action, e.g. updateEvent.bind(null, event.id, organizationId).
   * Passed in by the page instead of imported here, so this component
   * doesn't need to know actions.ts's actual path in your route tree.
   */
  action: (
    previous: NewEventState,
    formData: FormData,
  ) => Promise<NewEventState>;
  /** IANA names; pass the same list the create form uses if you have one */
  timezones: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a successful save so the parent can re-fetch the event */
  onSaved: () => void;
};

function toFormValues(event: any): Record<string, string> {
  return {
    name: event?.name ?? "",
    eventType: event?.eventType ?? "OTHER",
    date: event?.date ? String(event.date).slice(0, 10) : "",
    startTime: event?.startTime ?? "",
    endTime: event?.endTime ?? "",
    timezone: event?.timezone ?? "UTC",
    location: event?.location ?? "",
    description: event?.description ?? "",
    expectedAttendance:
      event?.expectedAttendance != null ? String(event.expectedAttendance) : "",
    targetAttendance:
      event?.targetAttendance != null ? String(event.targetAttendance) : "",
    ...Object.fromEntries(
      EXPECTED_ROLE_FIELDS.map(({ key }) => [
        key,
        event?.[key] != null ? String(event[key]) : "",
      ]),
    ),
    registrationUrl: event?.registrationUrl ?? "",
    ticketPrice: event?.ticketPrice != null ? String(event.ticketPrice) : "",
    currency: event?.currency ?? CURRENCIES[0],
    isPublic: event?.isPublic ? "on" : "",
  };
}

export function EditEventModal({
  event,
  action,
  timezones,
  open,
  onOpenChange,
  onSaved,
}: Props) {
  const [state, formAction, pending] = useActionState<NewEventState, FormData>(
    action,
    { values: toFormValues(event) },
  );
  const timezoneRef = useRef<HTMLSelectElement>(null);

  // Radix unmounts DialogContent on close, so this component (and its
  // useActionState) remounts fresh from `event` every time it is reopened —
  // that's what makes Cancel discard unsaved edits for free.
  useEffect(() => {
    if (state.success) {
      onSaved();
      onOpenChange(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);

  const values = state.values ?? toFormValues(event);
  const errors = state.fieldErrors ?? {};

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*
        `max-w-none` clears shadcn's default `max-w-lg` on DialogContent,
        which was silently capping the previous width at ~512px no matter
        what we set. Below lg (tablet/mobile) that leaves a plain 95vw —
        responsive, never wider than the screen. At lg and up, width is
        locked to half the viewport (floored at 42rem so a 1024px-wide
        laptop window still has room for the 6-column grid, capped at
        64rem so it doesn't sprawl on an ultrawide monitor).
      */}
      <DialogContent className="max-h-[85vh] w-[95vw] max-w-none overflow-y-auto lg:w-1/2 lg:min-w-[42rem] lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Edit event</DialogTitle>
        </DialogHeader>

        <form action={formAction} className="space-y-6">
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

          <DialogFooter className="flex-wrap gap-2 border-t border-border pt-5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-10 px-5 text-xs"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={pending}
              className="h-10 px-5 text-xs"
            >
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
