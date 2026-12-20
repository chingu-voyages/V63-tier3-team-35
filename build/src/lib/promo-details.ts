import { formatEventDate, formatTicketPrice } from "@/lib/event-format";

/**
 * The confirmed facts promotional copy must carry, and the checks that they
 * are still there. No server-only imports: the event page uses the same
 * checks on a draft while the organizer edits it.
 */

export const PROMO_TONES = {
  friendly: "Friendly",
  professional: "Professional",
  excited: "Excited",
  formal: "Formal",
  playful: "Playful",
} as const;
export type PromoTone = keyof typeof PROMO_TONES;

/** Field limits, shared by the form's `maxLength` and the API's checks */
export const PROMO_LIMITS = {
  targetAudience: 200,
  purpose: 300,
  callToAction: 150,
  revisionRequest: 300,
  emailSubject: 200,
  emailBody: 5000,
  socialCaption: 1000,
} as const;

export type PromoBrief = {
  targetAudience: string;
  purpose: string;
  tone: PromoTone;
  callToAction: string;
};

export type PromoCopy = {
  emailSubject: string;
  emailBody: string;
  socialCaption: string;
};

/** A saved draft as the API returns it */
export type PromoDraftRecord = PromoBrief &
  PromoCopy & {
    id: string;
    eventId: string;
    parentDraftId: string | null;
    revisionRequest: string | null;
    editedByUser: boolean;
    createdAt: string;
  };

export type PromoEventInput = {
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  location: string;
  description?: string | null;
  registrationUrl?: string | null;
  ticketPrice?: { toString(): string } | number | null;
  currency?: string | null;
};

/** The four details every piece of copy has to state, in display order */
export const REQUIRED_DETAILS = [
  { key: "date", label: "Date" },
  { key: "time", label: "Time" },
  { key: "location", label: "Location" },
  { key: "registrationLink", label: "Registration link" },
] as const;
export type DetailKey = (typeof REQUIRED_DETAILS)[number]["key"];

export type ConfirmedDetails = Record<DetailKey, string> & {
  /** The stored values the checks compare against */
  raw: { date: string; startTime: string };
};

const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

/**
 * The details an event still needs before copy can be written for it.
 * Nothing is ever guessed: the organizer is asked for these instead.
 */
export function missingDetails(event: PromoEventInput): DetailKey[] {
  const missing: DetailKey[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date ?? "")) missing.push("date");
  if (!event.startTime?.trim() || !event.endTime?.trim()) missing.push("time");
  if (!event.location?.trim()) missing.push("location");
  if (!isHttpUrl(event.registrationUrl?.trim() ?? ""))
    missing.push("registrationLink");
  return missing;
}

/** The details exactly as they should read in the copy */
export function confirmedDetails(event: PromoEventInput): ConfirmedDetails {
  return {
    date: formatEventDate(event.date),
    time: `${event.startTime}–${event.endTime} (${event.timezone.replaceAll("_", " ")})`,
    location: event.location.trim(),
    registrationLink: (event.registrationUrl ?? "").trim(),
    raw: { date: event.date, startTime: event.startTime },
  };
}

/** What the model is told about the event: confirmed facts and nothing else */
export function promoEventFacts(event: PromoEventInput) {
  const { date, time, location, registrationLink } = confirmedDetails(event);
  return {
    name: event.name,
    date,
    time,
    location,
    registrationLink,
    ticketPrice: formatTicketPrice(
      event.ticketPrice ?? null,
      event.currency ?? null,
    ),
    description: event.description?.trim() || null,
  };
}

const MONTHS = [
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
];

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, " ");

/** "10 Dec", "December 10th" and "2026-12-10" all count as the date */
function mentionsDate(text: string, isoDate: string) {
  if (text.includes(isoDate)) return true;
  const [, month, day] = isoDate.split("-").map(Number);
  const monthName = MONTHS[month - 1];
  if (!monthName || !day) return false;
  return (
    new RegExp(`\\b${monthName}`, "i").test(text) &&
    new RegExp(`(^|[^\\d:.])0?${day}(st|nd|rd|th)?(?![\\d:])`, "i").test(text)
  );
}

const MONTH_WORD =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/**
 * Dates written in `text` that are not the event's, as they were written:
 * "12 December", "Dec 5th". The copy may have good reason to carry one (a
 * registration deadline, say), so this is for pointing them out, not for
 * refusing them.
 */
export function otherDatesInText(text: string, isoDate: string): string[] {
  const [, eventMonth, eventDay] = isoDate.split("-").map(Number);
  const found = new Set<string>();
  const note = (written: string, day: string, month: string) => {
    const monthNumber = MONTHS.indexOf(month.slice(0, 3).toLowerCase()) + 1;
    if (Number(day) > 31 || Number(day) < 1) return;
    if (Number(day) !== eventDay || monthNumber !== eventMonth)
      found.add(written.replace(/\s+/g, " ").trim());
  };
  // "12 December", "12th of Dec"
  const dayFirst = new RegExp(
    `(?<![\\d:.])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_WORD}\\b`,
    "gi",
  );
  for (const match of text.matchAll(dayFirst)) note(match[0], match[1], match[2]);
  // "December 12", "Dec. 12th" (but not the year in "10 Dec 2027")
  const monthFirst = new RegExp(
    `\\b${MONTH_WORD}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])`,
    "gi",
  );
  for (const match of text.matchAll(monthFirst)) {
    // "10 Dec 20" inside "10 Dec 2027" is the event's own date, read backwards
    const before = text.slice(0, match.index).match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?$/);
    if (!before) note(match[0], match[2], match[1]);
  }
  return [...found];
}

/** "18:00", "6 PM", "6pm" and "6:00 p.m." all count as an 18:00 start */
function mentionsTime(text: string, startTime: string) {
  if (text.includes(startTime)) return true;
  const [hours, minutes] = startTime.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return false;
  const hour12 = hours % 12 || 12;
  const mins = String(minutes).padStart(2, "0");
  const clock = minutes === 0 ? `${hour12}(:00)?` : `${hour12}:${mins}`;
  const half = hours < 12 ? "a" : "p";
  return new RegExp(`(^|[^\\d:])${clock}\\s*${half}\\.?\\s*m`, "i").test(text);
}

/**
 * Which confirmed details `text` does not state. The date and time may be
 * worded differently ("10 December", "6pm"); the location and the link have
 * to appear as they are saved.
 */
export function missingFromText(
  text: string,
  details: ConfirmedDetails,
): DetailKey[] {
  const missing: DetailKey[] = [];
  if (!mentionsDate(text, details.raw.date)) missing.push("date");
  if (!mentionsTime(text, details.raw.startTime)) missing.push("time");
  if (!squash(text).includes(squash(details.location)))
    missing.push("location");
  if (!text.includes(details.registrationLink)) missing.push("registrationLink");
  return missing;
}

const EMAIL_LINE: Record<DetailKey, string> = {
  date: "Date",
  time: "Time",
  location: "Location",
  registrationLink: "Register",
};

/**
 * Makes sure generated copy states all four details by adding whichever the
 * model left out (or reworded beyond recognition), in their confirmed form.
 * The copy is never trusted to have them: this is the guarantee.
 */
export function withConfirmedDetails<T extends { emailBody: string; socialCaption: string }>(
  copy: T,
  details: ConfirmedDetails,
): T {
  const fromEmail = missingFromText(copy.emailBody, details);
  const fromCaption = missingFromText(copy.socialCaption, details);
  return {
    ...copy,
    emailBody: fromEmail.length
      ? `${copy.emailBody.trimEnd()}\n\n${fromEmail
          .map((key) => `${EMAIL_LINE[key]}: ${details[key]}`)
          .join("\n")}`
      : copy.emailBody,
    socialCaption: fromCaption.length
      ? `${copy.socialCaption.trimEnd()}\n${fromCaption
          .map((key) => details[key])
          .join(" · ")}`
      : copy.socialCaption,
  };
}
