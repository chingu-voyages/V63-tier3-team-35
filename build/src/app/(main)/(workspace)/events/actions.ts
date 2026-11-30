"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseEventInput, prisma } from "@/lib/db";
import {
  CURRENCIES,
  EVENT_TYPE_LABELS,
  isValidTimezone,
} from "@/lib/event-format";
import { ensureOrganizationId } from "@/lib/workspace";

export type NewEventState = {
  /** Form-level message, shown above the fields */
  message?: string;
  fieldErrors?: Record<string, string>;
  /** What the user typed, so a failed submit does not clear the form */
  values?: Record<string, string>;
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

export async function createEvent(
  _previous: NewEventState,
  formData: FormData,
): Promise<NewEventState> {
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
  if (!values.description)
    fieldErrors.description = "Add a short description.";

  const attendance = (key: "expectedAttendance" | "targetAttendance") => {
    if (!/^\d+$/.test(values[key]) || Number(values[key]) > MAX_ATTENDANCE) {
      fieldErrors[key] = `Enter a whole number from 0 to ${MAX_ATTENDANCE.toLocaleString("en")}.`;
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

  if (values.registrationUrl && !isHttpUrl(values.registrationUrl))
    fieldErrors.registrationUrl =
      "Enter a full link, starting with https://.";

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

  if (Object.keys(fieldErrors).length)
    return {
      message: "Check the highlighted fields and try again.",
      fieldErrors,
      values,
    };

  let eventId: string;
  try {
    const organizationId = await ensureOrganizationId(
      text("workspaceName").slice(0, 80) || "Guest workspace",
    );
    // Same validation the API applies, so both entry points agree
    const { data, errors } = parseEventInput({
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
      registrationUrl: values.registrationUrl || null,
      ticketPrice,
      currency: ticketPrice === null ? null : values.currency,
      isPublic: values.isPublic === "on",
      organizationId,
    });
    if (errors.length) return { message: `${errors.join(". ")}.`, values };

    const event = await prisma.event.create({
      data: { ...data, organizationId } as never,
      select: { id: true },
    });
    eventId = event.id;
  } catch (error) {
    console.error("createEvent failed", error);
    return {
      message: "We couldn't save the event. Please try again.",
      values,
    };
  }

  // redirect() throws, so it must stay outside the try/catch
  revalidatePath("/events");
  redirect(`/events/${eventId}`);
}
