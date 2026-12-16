/** Display helpers for events. No server-only imports: used by client code too. */

export const EVENT_TYPE_LABELS = {
  DEMO_DAY: "Demo day",
  NETWORKING: "Networking",
  TRAINING: "Training",
  WORKSHOP: "Workshop",
  OTHER: "Other",
} as const;

/**
 * The expected audience of an event, one optional count per attendee role.
 * `role` is the AttendeeRole it is compared against once people register.
 */
export const EXPECTED_ROLE_FIELDS = [
  { key: "expectedFounders", role: "FOUNDER", label: "Founders" },
  { key: "expectedInvestors", role: "INVESTOR", label: "Investors" },
  { key: "expectedMentors", role: "MENTOR", label: "Mentors" },
  { key: "expectedStudents", role: "STUDENT", label: "Students" },
  { key: "expectedOthers", role: "OTHER", label: "Other" },
] as const;

export const CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const;

export function eventTypeLabel(eventType: string) {
  return (
    EVENT_TYPE_LABELS[eventType as keyof typeof EVENT_TYPE_LABELS] ?? "Other"
  );
}

/** "2026-12-10" -> "Thu, 10 Dec 2026". Falls back to the raw value. */
export function formatEventDate(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function isValidTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** Today's date as YYYY-MM-DD in the given IANA timezone */
function todayIn(timezone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: isValidTimezone(timezone) ? timezone : "UTC",
  }).format(new Date());
}

/** An event is past once its calendar day is over where it takes place */
export function isPastEvent(event: {
  date: string;
  timezone: string;
  status: string;
}) {
  return event.status === "COMPLETED" || event.date < todayIn(event.timezone);
}

export function formatTicketPrice(
  price: { toString(): string } | number | null,
  currency: string | null,
) {
  const amount = price === null ? 0 : Number(price);
  if (!amount) return "Free";
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount);
  } catch {
    return `${amount} ${currency ?? ""}`.trim();
  }
}
