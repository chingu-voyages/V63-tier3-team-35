"use client";

import { redirect } from "next/navigation";
import {
  CURRENCIES,
  EVENT_TYPE_LABELS,
  EXPECTED_ROLE_FIELDS,
  isValidTimezone,
} from "@/lib/event-format";
import { currentDeviceUniqueId } from "@/lib/auth/ui";

export type NewEventState = {
  /** Form-level message, shown above the fields */
  message?: string;
  fieldErrors?: Record<string, string>;
  /** What the user typed, so a failed submit does not clear the form */
  values?: Record<string, string>;
  /** Set once an update has actually saved, so the caller can react */
  success?: boolean;
};

const FIELDS = [
  "name",
  "eventType",
  "date",
  "startTime",
  "endTime",
  "timezone",
  "location",
  "description",
  "expectedAttendance",
  "targetAttendance",
  ...EXPECTED_ROLE_FIELDS.map((field) => field.key),
  "registrationUrl",
  "ticketPrice",
  "currency",
  "isPublic",
] as const;

const MAX_ATTENDANCE = 1_000_000;
const MAX_TICKET_PRICE = 99_999_999.99; // Decimal(10, 2)
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isHttpUrl(value: string) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/**
 * Shared by createEvent and updateEvent so the edit form enforces exactly
 * the same rules as the create form. Returns the raw string `values` (to
 * repopulate the form on error) alongside the typed `data` ready to send
 * to the API, and any `fieldErrors`.
 */
function validateEventFields(formData: FormData) {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const values = Object.fromEntries(FIELDS.map((key) => [key, text(key)]));
  const fieldErrors: Record<string, string> = {};

  if (!values.name) fieldErrors.name = "Give the event a name.";
  else if (values.name.length > 120)
    fieldErrors.name = "Keep the name under 120 characters.";

  if (!(values.eventType in EVENT_TYPE_LABELS))
    fieldErrors.eventType = "Choose an event type.";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date))
    fieldErrors.date = "Choose a date.";
  if (!TIME.test(values.startTime))
    fieldErrors.startTime = "Choose a start time.";
  if (!TIME.test(values.endTime)) fieldErrors.endTime = "Choose an end time.";
  else if (TIME.test(values.startTime) && values.endTime <= values.startTime)
    fieldErrors.endTime = "The end time must be after the start time.";

  if (!isValidTimezone(values.timezone))
    fieldErrors.timezone = "Choose a timezone.";
  if (!values.location) fieldErrors.location = "Say where the event happens.";
  if (!values.description) fieldErrors.description = "Add a short description.";

  const attendance = (
    key:
      | "expectedAttendance"
      | "targetAttendance"
      | (typeof EXPECTED_ROLE_FIELDS)[number]["key"],
  ) => {
    if (!/^\d+$/.test(values[key]) || Number(values[key]) > MAX_ATTENDANCE) {
      fieldErrors[key] =
        `Enter a whole number from 0 to ${MAX_ATTENDANCE.toLocaleString("en")}.`;
      return undefined;
    }
    return Number(values[key]);
  };
  const expectedAttendance = values.expectedAttendance
    ? attendance("expectedAttendance")
    : undefined;
  if (!values.expectedAttendance)
    fieldErrors.expectedAttendance = "Enter how many people you expect.";
  const targetAttendance = values.targetAttendance
    ? attendance("targetAttendance")
    : undefined;

  // Blank means "no estimate", which is not the same as expecting nobody
  const expectedRoles = Object.fromEntries(
    EXPECTED_ROLE_FIELDS.map(({ key }) => [
      key,
      values[key] ? (attendance(key) ?? null) : null,
    ]),
  );

  if (values.registrationUrl && !isHttpUrl(values.registrationUrl))
    fieldErrors.registrationUrl = "Enter a full link, starting with https://.";

  let ticketPrice: number | null = null;
  if (values.ticketPrice) {
    const price = Number(values.ticketPrice);
    if (
      !/^\d+(\.\d{1,2})?$/.test(values.ticketPrice) ||
      price > MAX_TICKET_PRICE
    )
      fieldErrors.ticketPrice = "Enter a price such as 2500 or 19.99.";
    else if (price > 0) ticketPrice = price;
  }
  if (
    ticketPrice !== null &&
    !(CURRENCIES as readonly string[]).includes(values.currency)
  )
    fieldErrors.currency = "Choose a currency.";

  const data = {
    name: values.name,
    eventType: values.eventType,
    date: values.date,
    startTime: values.startTime,
    endTime: values.endTime,
    timezone: values.timezone,
    location: values.location,
    description: values.description,
    expectedAttendance,
    targetAttendance,
    ...expectedRoles,
    registrationUrl: values.registrationUrl || null,
    ticketPrice,
    currency: ticketPrice === null ? null : values.currency,
    isPublic: values.isPublic === "on",
  };

  return { values, fieldErrors, data };
}

export async function createEvent(
  _previous: NewEventState,
  formData: FormData,
): Promise<NewEventState> {
  const { values, fieldErrors, data } = validateEventFields(formData);

  if (Object.keys(fieldErrors).length)
    return {
      message: "Check the highlighted fields and try again.",
      fieldErrors,
      values,
    };

  let eventId: string;
  try {
    const organizationId = await currentDeviceUniqueId();
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SITE_URL}/api/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, organizationId }),
      },
    );
    const eventData = await response.json();
    eventId = eventData.eventId;
  } catch (error) {
    console.error("createEvent failed", error);
    return {
      message: "We couldn't save the event. Please try again.",
      values,
    };
  }

  redirect(`/events/${eventId}`);
}

/**
 * Bind eventId and organizationId before passing this to useActionState,
 * e.g. updateEvent.bind(null, event.id, organizationId). Unlike
 * createEvent it never redirects: the edit form lives in a modal over the
 * details page, so a successful save just reports `success` and lets the
 * caller close the modal and re-fetch the event.
 */
export async function updateEvent(
  eventId: string,
  organizationId: string,
  _previous: NewEventState,
  formData: FormData,
): Promise<NewEventState> {
  const { values, fieldErrors, data } = validateEventFields(formData);

  if (Object.keys(fieldErrors).length)
    return {
      message: "Check the highlighted fields and try again.",
      fieldErrors,
      values,
    };

  try {
    const response = await fetch(
      `http://localhost:3000/api/events/${eventId}?orgId=${organizationId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      },
    );
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return {
        message:
          body?.error ?? "We couldn't save the changes. Please try again.",
        values,
      };
    }
  } catch (error) {
    console.error("updateEvent failed", error);
    return {
      message: "We couldn't save the changes. Please try again.",
      values,
    };
  }

  return { values, success: true };
}
