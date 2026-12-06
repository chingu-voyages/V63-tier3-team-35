"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCIES, EVENT_TYPE_LABELS } from "@/lib/event-format";
import { createEvent, type NewEventState } from "../actions";

// Form-sized overrides of the compact design-system controls
const input = "h-9 rounded-md bg-background px-2.5 text-sm md:text-sm";
const selectTrigger = `${input} w-full`;
// No Textarea or long-list select in components/ui yet: these native
// controls carry the same tokens as Input
const nativeControl =
  "w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20";
const dangerText = "text-[hsl(var(--vt-danger-text))]";

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string;
  className?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
};

function Field({ id, label, hint, optional, error, className, children }: FieldProps) {
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div className={className}>
      <Label htmlFor={id} className="gap-1 text-xs font-bold">
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs leading-snug text-muted-foreground">
          {hint}
        </p>
      )}
      <div className="mt-1.5">
        {children({
          id,
          name: id,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
        })}
      </div>
      {error && (
        <p id={`${id}-error`} className={`mt-1 text-xs leading-snug font-medium ${dangerText}`}>
          {error}
        </p>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-border pt-5">
      <legend className="float-left mb-3 w-full text-sm leading-tight font-black text-foreground">
        {title}
      </legend>
      <div className="clear-both grid gap-4 sm:grid-cols-6">{children}</div>
    </fieldset>
  );
}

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

      <Section title="Basics">
        <Field id="name" label="Event name" error={errors.name} className="sm:col-span-4">
          {(props) => (
            <Input
              {...props}
              type="text"
              required
              maxLength={120}
              defaultValue={values.name}
              placeholder="Winter Demo Day"
              className={input}
            />
          )}
        </Field>
        <Field id="eventType" label="Type" error={errors.eventType} className="sm:col-span-2">
          {({ name, ...trigger }) => (
            <Select
              key={values.eventType}
              name={name}
              items={EVENT_TYPE_LABELS}
              defaultValue={values.eventType ?? "OTHER"}
            >
              <SelectTrigger {...trigger} className={selectTrigger}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field
          id="description"
          label="Description"
          hint="What happens, and who it is for."
          error={errors.description}
          className="sm:col-span-6"
        >
          {(props) => (
            <textarea
              {...props}
              required
              rows={4}
              defaultValue={values.description}
              className={`${nativeControl} py-2 leading-normal`}
            />
          )}
        </Field>
      </Section>

      <Section title="When and where">
        <Field id="date" label="Date" error={errors.date} className="sm:col-span-2">
          {(props) => (
            <Input {...props} type="date" required defaultValue={values.date} className={input} />
          )}
        </Field>
        <Field id="startTime" label="Starts" error={errors.startTime} className="sm:col-span-2">
          {(props) => (
            <Input
              {...props}
              type="time"
              required
              defaultValue={values.startTime}
              className={input}
            />
          )}
        </Field>
        <Field id="endTime" label="Ends" error={errors.endTime} className="sm:col-span-2">
          {(props) => (
            <Input
              {...props}
              type="time"
              required
              defaultValue={values.endTime}
              className={input}
            />
          )}
        </Field>
        <Field id="timezone" label="Timezone" error={errors.timezone} className="sm:col-span-3">
          {(props) => (
            <select
              {...props}
              ref={timezoneRef}
              key={values.timezone}
              defaultValue={values.timezone ?? "UTC"}
              className={`${nativeControl} h-9`}
            >
              {timezones.map((timezone) => (
                <option key={timezone} value={timezone}>
                  {timezone.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          id="location"
          label="Location"
          hint="A venue and area, or “Online”."
          error={errors.location}
          className="sm:col-span-6"
        >
          {(props) => (
            <Input
              {...props}
              type="text"
              required
              defaultValue={values.location}
              placeholder="Lagos Founders Hub, Yaba"
              className={input}
            />
          )}
        </Field>
      </Section>

      <Section title="Attendance">
        <Field
          id="expectedAttendance"
          label="Expected attendance"
          hint="Your realistic estimate."
          error={errors.expectedAttendance}
          className="sm:col-span-3"
        >
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="numeric"
              required
              min={0}
              step={1}
              defaultValue={values.expectedAttendance}
              className={input}
            />
          )}
        </Field>
        <Field
          id="targetAttendance"
          label="Target attendance"
          hint="The number you are aiming for."
          optional
          error={errors.targetAttendance}
          className="sm:col-span-3"
        >
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={values.targetAttendance}
              className={input}
            />
          )}
        </Field>
      </Section>

      <Section title="Registration">
        <Field
          id="registrationUrl"
          label="Registration link"
          optional
          error={errors.registrationUrl}
          className="sm:col-span-6"
        >
          {(props) => (
            <Input
              {...props}
              type="url"
              defaultValue={values.registrationUrl}
              placeholder="https://"
              className={input}
            />
          )}
        </Field>
        <Field
          id="ticketPrice"
          label="Ticket price"
          hint="Leave empty for a free event."
          optional
          error={errors.ticketPrice}
          className="sm:col-span-3"
        >
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              defaultValue={values.ticketPrice}
              className={input}
            />
          )}
        </Field>
        <Field
          id="currency"
          label="Currency"
          hint="Used when there is a price."
          error={errors.currency}
          className="sm:col-span-3"
        >
          {({ name, ...trigger }) => (
            <Select
              key={values.currency}
              name={name}
              defaultValue={values.currency ?? CURRENCIES[0]}
            >
              <SelectTrigger {...trigger} className={selectTrigger}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((currency) => (
                  <SelectItem key={currency} value={currency}>
                    {currency}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <label className="flex cursor-pointer items-start gap-2.5 sm:col-span-6">
          <input
            type="checkbox"
            name="isPublic"
            key={values.isPublic}
            defaultChecked={values.isPublic === "on"}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            <span className="block text-xs leading-tight font-bold text-foreground">
              List this event publicly
            </span>
            <span className="mt-1 block text-xs leading-snug text-muted-foreground">
              Anyone with the link can see its details. Leave off to keep it
              in your workspace only.
            </span>
          </span>
        </label>
      </Section>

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
