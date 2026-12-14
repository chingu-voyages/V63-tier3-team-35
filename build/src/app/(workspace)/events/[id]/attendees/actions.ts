"use client";

export const ATTENDEE_ROLE_LABELS = {
  FOUNDER: "Founder",
  INVESTOR: "Investor",
  MENTOR: "Mentor",
  STUDENT: "Student",
  OTHER: "Other",
} as const;

export const PROMO_SOURCE_LABELS = {
  EMAIL: "Email",
  SOCIAL_MEDIA: "Social media",
  REFERRAL: "Referral",
  WEBSITE: "Website",
  OTHER: "Other",
} as const;

export const GENDER_LABELS = {
  FEMALE: "Female",
  MALE: "Male",
  NON_BINARY: "Non-binary",
  PREFER_NOT_TO_SAY: "Prefer not to say",
} as const;

export const MIN_AGE = 1;
export const MAX_AGE = 120;

export type CheckInRecord = { checkedInAt: string };

/** An attendee as the API returns it: the registration plus the person */
export type AttendeeRecord = {
  id: string;
  eventId: string;
  registrationId: string;
  attendeeRole: string | null;
  promoSourceCode: string | null;
  promoSourceOther: string | null;
  registeredAt: string;
  user: {
    fullName: string;
    email: string | null;
    city: string | null;
    company: string | null;
    // Optional until the API stores them (see docs/backend-attendees.md)
    age?: number | null;
    gender?: string | null;
  } | null;
  /** null or missing = not checked in */
  checkIn?: CheckInRecord | null;
};

export type AttendeeState = {
  /** Form-level message, shown above the fields */
  message?: string;
  fieldErrors?: Record<string, string>;
  /** What the user typed, so a failed submit does not clear the form */
  values?: Record<string, string>;
  success?: boolean;
  /** Set after a successful add, so the form can show the new ID */
  registrationId?: string;
  attendeeName?: string;
  attendeeId?: string;
};

const FIELDS = [
  "fullName",
  "email",
  "company",
  "city",
  "age",
  "gender",
  "attendeeRole",
  "promoSourceCode",
  "promoSourceOther",
] as const;

const EMAIL = /^\S+@\S+\.\S+$/;

/**
 * Shared by createAttendee and updateAttendee so the edit form enforces
 * exactly the same rules as the add form. Returns the raw string `values`
 * (to repopulate the form on error), any `fieldErrors`, and the typed
 * `data` ready to send to the API.
 */
function validateAttendeeFields(formData: FormData) {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const values = Object.fromEntries(FIELDS.map((key) => [key, text(key)]));
  const fieldErrors: Record<string, string> = {};

  if (!values.fullName) fieldErrors.fullName = "Enter the attendee's name.";
  else if (values.fullName.length > 120)
    fieldErrors.fullName = "Keep the name under 120 characters.";

  if (!values.email) fieldErrors.email = "Enter an email address.";
  else if (!EMAIL.test(values.email))
    fieldErrors.email = "Enter a valid email address, like ada@example.com.";

  if (values.age) {
    const age = Number(values.age);
    if (!/^\d+$/.test(values.age) || age < MIN_AGE || age > MAX_AGE)
      fieldErrors.age = `Enter an age in years, from ${MIN_AGE} to ${MAX_AGE}.`;
  }
  if (values.gender && !(values.gender in GENDER_LABELS))
    fieldErrors.gender = "Choose an option from the list.";

  if (values.attendeeRole && !(values.attendeeRole in ATTENDEE_ROLE_LABELS))
    fieldErrors.attendeeRole = "Choose a role from the list.";
  if (values.promoSourceCode && !(values.promoSourceCode in PROMO_SOURCE_LABELS))
    fieldErrors.promoSourceCode = "Choose a source from the list.";
  if (values.promoSourceCode === "OTHER" && !values.promoSourceOther)
    fieldErrors.promoSourceOther = "Say where they heard about the event.";

  const data = {
    fullName: values.fullName,
    email: values.email.toLowerCase(),
    company: values.company || null,
    city: values.city || null,
    age: values.age && !fieldErrors.age ? Number(values.age) : null,
    gender: values.gender || null,
    attendeeRole: values.attendeeRole || null,
    promoSourceCode: values.promoSourceCode || null,
    promoSourceOther:
      values.promoSourceCode === "OTHER" ? values.promoSourceOther : null,
  };

  return { values, fieldErrors, data };
}

/** POST or PUT the validated data; returns the saved attendee or an error */
async function saveAttendee(
  url: string,
  method: "POST" | "PUT",
  data: Record<string, unknown>,
  fallback: string,
): Promise<{ attendee: AttendeeRecord } | { error: string }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.attendee)
      return { error: body?.error ?? fallback };
    return { attendee: body.attendee };
  } catch (error) {
    console.error("saveAttendee failed", error);
    return { error: fallback };
  }
}

/**
 * Bind eventId and organizationId before passing this to useActionState,
 * e.g. createAttendee.bind(null, eventId, organizationId). On success it
 * reports the generated registration ID instead of redirecting, so the form
 * can show it to the organizer.
 */
export async function createAttendee(
  eventId: string,
  organizationId: string,
  _previous: AttendeeState,
  formData: FormData,
): Promise<AttendeeState> {
  const { values, fieldErrors, data } = validateAttendeeFields(formData);
  if (Object.keys(fieldErrors).length)
    return {
      message: "Check the highlighted fields and try again.",
      fieldErrors,
      values,
    };

  const result = await saveAttendee(
    `/api/events/${eventId}/attendees?orgId=${encodeURIComponent(organizationId)}`,
    "POST",
    data,
    "We couldn't add the attendee. Please try again.",
  );
  if ("error" in result) return { message: result.error, values };

  return {
    success: true,
    registrationId: result.attendee.registrationId,
    attendeeName: result.attendee.user?.fullName ?? values.fullName,
    attendeeId: result.attendee.id,
  };
}

/** Bind eventId, attendeeId and organizationId before use, as above */
export async function updateAttendee(
  eventId: string,
  attendeeId: string,
  organizationId: string,
  _previous: AttendeeState,
  formData: FormData,
): Promise<AttendeeState> {
  const { values, fieldErrors, data } = validateAttendeeFields(formData);
  if (Object.keys(fieldErrors).length)
    return {
      message: "Check the highlighted fields and try again.",
      fieldErrors,
      values,
    };

  const result = await saveAttendee(
    `/api/events/${eventId}/attendees/${attendeeId}?orgId=${encodeURIComponent(organizationId)}`,
    "PUT",
    data,
    "We couldn't save the changes. Please try again.",
  );
  if ("error" in result) return { message: result.error, values };

  return { values, success: true };
}

/**
 * Checks an attendee in (POST) or reverses a check-in (DELETE). The API
 * answers a second check-in with 409 and the existing record, which is
 * reported as `duplicate` so the list can show the original time instead of
 * recording a new one.
 */
export async function setCheckIn(
  eventId: string,
  attendeeId: string,
  organizationId: string,
  checkedIn: boolean,
): Promise<
  { checkIn: CheckInRecord | null; duplicate?: boolean } | { error: string }
> {
  const fallback = checkedIn
    ? "We couldn't record the check-in. Please try again."
    : "We couldn't undo the check-in. Please try again.";
  try {
    const response = await fetch(
      `/api/events/${eventId}/attendees/${attendeeId}/check-in?orgId=${encodeURIComponent(organizationId)}`,
      { method: checkedIn ? "POST" : "DELETE" },
    );
    const body = await response.json().catch(() => null);
    if (response.status === 409 && body?.checkIn)
      return { checkIn: body.checkIn, duplicate: true };
    if (!response.ok || !body || !("checkIn" in body))
      return { error: body?.error ?? fallback };
    return { checkIn: body.checkIn };
  } catch (error) {
    console.error("setCheckIn failed", error);
    return { error: fallback };
  }
}
