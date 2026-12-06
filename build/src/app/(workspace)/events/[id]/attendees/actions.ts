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

export type AttendeeState = {
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  success?: boolean;
};

const FIELDS = [
  "fullName", "email", "company", "city",
  "attendeeRole", "promoSourceCode", "promoSourceOther",
] as const;

export async function createAttendee(
  eventId: string,
  organizationId: string,
  _previous: AttendeeState,
  formData: FormData,
): Promise<AttendeeState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const values = Object.fromEntries(FIELDS.map((key) => [key, text(key)]));
  const fieldErrors: Record<string, string> = {};

  if (!values.fullName) fieldErrors.fullName = "Enter the attendee's name.";
  if (values.email && !/^\S+@\S+\.\S+$/.test(values.email))
    fieldErrors.email = "Enter a valid email address.";
  if (values.promoSourceCode === "OTHER" && !values.promoSourceOther)
    fieldErrors.promoSourceOther = "Say where they heard about the event.";

  if (Object.keys(fieldErrors).length)
    return {
      message: "Check the highlighted fields and try again.",
      fieldErrors,
      values,
    };

  try {
    const response = await fetch(
      `/api/events/${eventId}/attendees?orgId=${encodeURIComponent(organizationId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: values.fullName,
          email: values.email ? values.email.toLowerCase() : null,
          company: values.company || null,
          city: values.city || null,
          attendeeRole: values.attendeeRole || null,
          promoSourceCode: values.promoSourceCode || null,
          promoSourceOther:
            values.promoSourceCode === "OTHER" ? values.promoSourceOther : null,
        }),
      },
    );
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return {
        message: body?.error ?? "We couldn't add the attendee. Please try again.",
        values,
      };
    }
  } catch (error) {
    console.error("createAttendee failed", error);
    return { message: "We couldn't add the attendee. Please try again.", values };
  }

  return { success: true };
}