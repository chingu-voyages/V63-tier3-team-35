import { z } from "zod";
import { requestJson } from "@/lib/ai-config/json-completion";
import {
  PROMO_LIMITS,
  PROMO_TONES,
  confirmedDetails,
  promoEventFacts,
  withConfirmedDetails,
  type PromoBrief,
  type PromoCopy,
  type PromoEventInput,
  type PromoTone,
} from "@/lib/promo-details";

/**
 * AI-written promotional copy for an upcoming event: an email (subject and
 * body) and a short social media caption.
 *
 * The model is given the event's confirmed details and the organizer's
 * brief, and nothing about attendees. Whatever it writes, the date, time,
 * location and registration link are checked afterwards and added in their
 * confirmed form if they are missing (see withConfirmedDetails).
 *
 * Server-side only. Client code takes its types and checks from
 * lib/promo-details.ts.
 */

const SYSTEM_PROMPT = `You write promotional copy for events on behalf of the people organizing them.

You are given JSON with:
- "event": the confirmed facts about the event. These are the only facts you have.
- "brief": who the copy is for ("targetAudience"), what the event is for ("purpose"), the "tone" to write in, and the "callToAction" to close on.
- sometimes "currentDraft" and "changeRequest": copy that already exists and what the organizer wants changed.

Facts:
- State the event's date, time, location and registrationLink in the email body and again in the social caption. Copy each one exactly as given, character for character. Do not reword, reformat, shorten or translate them.
- Never invent anything: no speakers, agenda, prices, discounts, deadlines, sponsors, capacity, perks or statistics that are not in "event". That includes urgency you cannot back up, such as "space is limited" or "selling fast". If something is not given, leave it out.
- "ticketPrice" is either "Free" or the price. Say the event is free (lower case, in a normal sentence), or state the price exactly as given.

Writing:
- Speak to the target audience directly and keep to the tone throughout.
- "purpose" is the organizer's own goal for the event. Let it decide what you emphasise; do not quote it or attribute it to the reader.
- End the email body and the caption on the call to action, next to the registration link.
- "emailSubject": one line, under 70 characters, no emoji.
- "emailBody": 80 to 150 words of plain text in short paragraphs separated by a blank line. No markdown, no headings, no placeholders such as [Name], no sign-off name.
- "socialCaption": one or two short sentences plus the details, for a general social media post. At most two hashtags.

When "changeRequest" is given, revise "currentDraft" to do what it asks and change nothing else. The request takes priority over the length guidance above.
- "Shorter" means clearly fewer words than "currentDraft" in the email body and the caption: delete sentences, do not just rephrase them.
- A change of tone rewrites the wording, not the facts.
- Every rule under "Facts" still applies: if the request would change or remove a confirmed fact, keep the fact.

Answer with one JSON object and nothing else. It has exactly these keys, each a string: "emailSubject", "emailBody", "socialCaption".`;

const copySchema = z.object({
  emailSubject: z.string().trim().min(1),
  emailBody: z.string().trim().min(1),
  socialCaption: z.string().trim().min(1),
});

export type PromoRevision = { current: PromoCopy; request: string };

/** What is sent to the model, exported so the tests can see exactly that */
export function buildPromoRequest(
  event: PromoEventInput,
  brief: PromoBrief,
  revision?: PromoRevision,
) {
  return {
    event: promoEventFacts(event),
    brief: { ...brief, tone: PROMO_TONES[brief.tone] },
    ...(revision && {
      currentDraft: revision.current,
      changeRequest: revision.request,
    }),
  };
}

/**
 * Writes new copy from the brief or, with `revision`, a changed version of
 * an existing draft. Throws AiServiceError when the model cannot be used.
 */
export async function writePromoCopy(
  event: PromoEventInput,
  brief: PromoBrief,
  revision?: PromoRevision,
): Promise<PromoCopy> {
  const { data } = await requestJson({
    label: "Promotional copy",
    system: SYSTEM_PROMPT,
    user: JSON.stringify(buildPromoRequest(event, brief, revision)),
    schema: copySchema,
  });
  // A subject is one line, whatever came back
  const emailSubject = data.emailSubject.replace(/\s+/g, " ");
  return withConfirmedDetails(
    { ...data, emailSubject },
    confirmedDetails(event),
  );
}

type Parsed<T> = { data: T; errors?: never } | { data?: never; errors: Record<string, string> };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Validates the organizer's brief from a request body */
export function parsePromoBrief(body: Record<string, unknown>): Parsed<PromoBrief> {
  const errors: Record<string, string> = {};
  const targetAudience = text(body.targetAudience);
  const purpose = text(body.purpose);
  const callToAction = text(body.callToAction);
  const tone = text(body.tone) as PromoTone;

  if (!targetAudience) errors.targetAudience = "Say who this event is for.";
  else if (targetAudience.length > PROMO_LIMITS.targetAudience)
    errors.targetAudience = `Keep this under ${PROMO_LIMITS.targetAudience} characters.`;
  if (!purpose) errors.purpose = "Say what the event is for.";
  else if (purpose.length > PROMO_LIMITS.purpose)
    errors.purpose = `Keep this under ${PROMO_LIMITS.purpose} characters.`;
  if (!Object.hasOwn(PROMO_TONES, tone)) errors.tone = "Choose a tone.";
  if (!callToAction)
    errors.callToAction = "Say what you want readers to do.";
  else if (callToAction.length > PROMO_LIMITS.callToAction)
    errors.callToAction = `Keep this under ${PROMO_LIMITS.callToAction} characters.`;

  return Object.keys(errors).length
    ? { errors }
    : { data: { targetAudience, purpose, tone, callToAction } };
}

/** Validates the organizer's own edits to a draft */
export function parsePromoCopy(body: Record<string, unknown>): Parsed<PromoCopy> {
  const errors: Record<string, string> = {};
  const copy = {
    emailSubject: text(body.emailSubject).replace(/\s+/g, " "),
    emailBody: text(body.emailBody),
    socialCaption: text(body.socialCaption),
  };
  const names = {
    emailSubject: "The email subject",
    emailBody: "The email body",
    socialCaption: "The social caption",
  } as const;
  for (const key of Object.keys(names) as (keyof PromoCopy)[]) {
    if (!copy[key]) errors[key] = `${names[key]} can't be empty.`;
    else if (copy[key].length > PROMO_LIMITS[key])
      errors[key] = `${names[key]} is too long (${PROMO_LIMITS[key]} characters at most).`;
  }
  return Object.keys(errors).length ? { errors } : { data: copy };
}
