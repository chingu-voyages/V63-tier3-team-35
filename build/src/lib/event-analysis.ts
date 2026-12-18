import { z } from "zod";
import { EXPECTED_ROLE_FIELDS, eventTypeLabel } from "@/lib/event-format";

/**
 * AI analysis of a completed event.
 *
 * The figures are worked out here, in code, and the model is only asked to
 * put them into words. Nothing about an individual attendee leaves the app:
 * the model is sent grouped counts (so many founders, so many from Lagos),
 * never names, emails or companies.
 *
 * Server-side only, apart from the types, which the event page imports with
 * `import type`.
 */

export type GroupCount = {
  label: string;
  registered: number;
  checkedIn: number;
};

type Direction = "above" | "below" | "equal";

export type EventMetrics = {
  event: { name: string; type: string; date: string };
  size: {
    registrations: number;
    checkIns: number;
    /** Check-ins as a percentage of registrations; null with none registered */
    attendanceRatePercent: number | null;
    expectedAttendance: number;
    /** Spelled out, so the model never has to read a sign: "80 below" */
    checkInsVsExpected: { difference: number; direction: Direction };
    /** null when the organizer set no target */
    targetAttendance: number | null;
  };
  /** null when no attendee has a role or a city recorded */
  demographics: {
    /** `expected` is the organizer's own estimate for that role, if given */
    byRole: Array<GroupCount & { expected: number | null }>;
    byCity: GroupCount[];
  } | null;
  /** null for free events */
  revenue: {
    ticketPrice: number;
    currency: string;
    /** Every registration counts as one ticket sold */
    ticketsSold: number;
    total: number;
  } | null;
};

export type EventAnalysisSections = {
  summary: string;
  size: string;
  demographics: string | null;
  revenue: string | null;
};

/** What is saved with the event, in EventAnalysis.result */
export type EventAnalysisResult = {
  metrics: EventMetrics;
  sections: EventAnalysisSections;
};

/** The saved analysis as the API returns it */
export type SavedEventAnalysis = EventAnalysisResult & {
  model: string;
  generatedAt: string;
};

type EventInput = {
  name: string;
  eventType: string;
  date: string;
  expectedAttendance: number;
  targetAttendance: number;
  ticketPrice: { toString(): string } | number | null;
  currency: string | null;
} & Partial<Record<(typeof EXPECTED_ROLE_FIELDS)[number]["key"], number | null>>;

type AttendeeInput = {
  attendeeRole?: string | null;
  checkIn?: unknown;
  user?: { city?: string | null } | null;
};

const MAX_CITIES = 6;
const UNKNOWN = "Not recorded";

function tally(groups: Map<string, GroupCount>, label: string, here: boolean) {
  const group =
    groups.get(label.toLowerCase()) ??
    groups
      .set(label.toLowerCase(), { label, registered: 0, checkedIn: 0 })
      .get(label.toLowerCase())!;
  group.registered += 1;
  if (here) group.checkedIn += 1;
}

const bySize = (a: GroupCount, b: GroupCount) =>
  b.registered - a.registered || a.label.localeCompare(b.label);

/** Keeps the largest groups and folds the rest into one "Other" row */
function topGroups(groups: GroupCount[], limit: number, otherLabel: string) {
  const known = groups.filter((group) => group.label !== UNKNOWN).sort(bySize);
  const unknown = groups.filter((group) => group.label === UNKNOWN);
  const rest = known.slice(limit);
  const other = rest.length
    ? [
        {
          label: otherLabel,
          registered: rest.reduce((sum, group) => sum + group.registered, 0),
          checkedIn: rest.reduce((sum, group) => sum + group.checkedIn, 0),
        },
      ]
    : [];
  return [...known.slice(0, limit), ...other, ...unknown];
}

export function buildEventMetrics(
  event: EventInput,
  attendees: AttendeeInput[],
): EventMetrics {
  const registrations = attendees.length;
  const checkIns = attendees.filter((attendee) => attendee.checkIn).length;

  const roles = new Map<string, GroupCount>();
  const cities = new Map<string, GroupCount>();
  for (const attendee of attendees) {
    const here = Boolean(attendee.checkIn);
    tally(roles, attendee.attendeeRole ?? UNKNOWN, here);
    tally(cities, attendee.user?.city?.trim() || UNKNOWN, here);
  }

  const hasDemographics = attendees.some(
    (attendee) => attendee.attendeeRole || attendee.user?.city?.trim(),
  );
  // Roles in their usual order, each beside the organizer's own estimate
  const byRole = [
    ...EXPECTED_ROLE_FIELDS.map(({ key, role, label }) => ({
      label,
      registered: roles.get(role.toLowerCase())?.registered ?? 0,
      checkedIn: roles.get(role.toLowerCase())?.checkedIn ?? 0,
      expected: event[key] ?? null,
    })).filter((row) => row.registered > 0 || row.expected !== null),
    ...[...roles.values()]
      .filter((group) => group.label === UNKNOWN)
      .map((group) => ({ ...group, expected: null })),
  ];

  // Whole minor units, so 19.99 x 3 is not left to floating point
  const ticketPrice = event.ticketPrice === null ? 0 : Number(event.ticketPrice);
  const total = (Math.round(ticketPrice * 100) * registrations) / 100;

  return {
    event: {
      name: event.name,
      type: eventTypeLabel(event.eventType),
      date: event.date,
    },
    size: {
      registrations,
      checkIns,
      attendanceRatePercent: registrations
        ? Math.round((checkIns / registrations) * 100)
        : null,
      expectedAttendance: event.expectedAttendance,
      checkInsVsExpected: {
        difference: Math.abs(checkIns - event.expectedAttendance),
        direction:
          checkIns > event.expectedAttendance
            ? "above"
            : checkIns < event.expectedAttendance
              ? "below"
              : "equal",
      },
      targetAttendance: event.targetAttendance || null,
    },
    demographics: hasDemographics
      ? {
          byRole,
          byCity: topGroups([...cities.values()], MAX_CITIES, "Other cities"),
        }
      : null,
    revenue:
      ticketPrice > 0
        ? {
            ticketPrice,
            currency: event.currency || "USD",
            ticketsSold: registrations,
            total,
          }
        : null,
  };
}

/** A failure the organizer can be told about, with the HTTP status to use */
export class AnalysisError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const SECTION_GUIDES = {
  summary:
    "Two or three sentences on how the event performed overall, for a busy organizer.",
  size: "Registrations, check-ins and attendance rate, and how check-ins compare with the expected attendance and the target if there is one.",
  demographics:
    "Who came: the mix of roles and cities, and how roles compare with the organizer's estimates where given.",
  revenue: "Ticket revenue: price, tickets sold and the total.",
} as const;

const SYSTEM_PROMPT = `You write short performance analyses of completed events for the people who organized them.

You are given the event's figures as JSON. They are already correct and complete.
- Use only the figures given. Never calculate new numbers, estimate, or invent causes you cannot see in the data.
- Quote figures exactly as given, including the currency code.
- "Not recorded" groups are attendees with no value saved; say so plainly if they matter.
- Role counts and city counts are separate tallies of the same people. Never combine them: you cannot know which role came from which city.
- Write in plain language, in full sentences, with no headings, lists or markdown.
- Keep each section to two or three sentences.`;

/**
 * Asks the model to put the metrics into words. Only the sections the event
 * has data for are requested, so the model is never asked to write about
 * demographics or revenue that do not exist.
 */
export async function writeEventAnalysis(
  metrics: EventMetrics,
): Promise<{ sections: EventAnalysisSections; model: string }> {
  if (!process.env.OPENROUTER_API_KEY)
    throw new AnalysisError("The AI service is not set up yet.", 503);

  // Imported here, not at the top: the OpenAI client throws as soon as it is
  // constructed without a key, which would break this module for everyone
  const { chatClient, ANALYSIS_MODEL, ANALYSIS_FALLBACK_MODELS } = await import(
    "@/lib/ai-config/openrouter"
  );

  const wanted = (["summary", "size", "demographics", "revenue"] as const).filter(
    (key) => key === "summary" || metrics[key] !== null,
  );
  const sectionSchema = z.object(
    Object.fromEntries(wanted.map((key) => [key, z.string().trim().min(1)])),
  );

  let content: string | null | undefined;
  let model = ANALYSIS_MODEL;
  try {
    const completion = await chatClient.chat.completions.create(
      {
        model: ANALYSIS_MODEL,
        messages: [
          {
            role: "system",
            content: `${SYSTEM_PROMPT}\n\nAnswer with one JSON object and nothing else. It has exactly these keys, each a string:\n${wanted
              .map((key) => `- "${key}": ${SECTION_GUIDES[key]}`)
              .join("\n")}`,
          },
          { role: "user", content: JSON.stringify(metrics) },
        ],
        // JSON mode, not a JSON schema: the free Gemma endpoint accepts
        // `response_format` but not schema-enforced output, so the shape is
        // spelled out in the prompt and checked below
        response_format: { type: "json_object" },
        // @ts-expect-error `models` and `provider` are OpenRouter routing
        // extensions. Free models are often rate-limited upstream, so the
        // fallbacks are tried in order when the first choice is unavailable
        models: [ANALYSIS_MODEL, ...ANALYSIS_FALLBACK_MODELS],
        // Only route to providers that honour JSON mode
        provider: { require_parameters: true },
      },
      // A good answer takes 10 to 20 seconds, but close to 30 when the first
      // model is down and OpenRouter has to work through the fallbacks. Two
      // attempts of 40 seconds stay inside the route's 90 second limit
      { timeout: 40_000, maxRetries: 1 },
    );
    content = completion.choices[0]?.message?.content;
    // The model that actually answered, which may be a fallback
    model = completion.model || ANALYSIS_MODEL;
  } catch (error) {
    console.error("Event analysis request failed", error);
    const status = (error as { status?: number } | null)?.status;
    if (status === 429)
      throw new AnalysisError(
        "The AI service is busy or has reached its daily limit. Try again later.",
        429,
      );
    // The SDK's timeout error carries no status, only its class
    const { APIConnectionTimeoutError } = await import("openai");
    if (error instanceof APIConnectionTimeoutError)
      throw new AnalysisError(
        "The AI service took too long to answer. Try again in a moment.",
        504,
      );
    throw new AnalysisError(
      "The AI service could not be reached. Try again in a moment.",
      502,
    );
  }

  // JSON mode promises valid JSON, not the right keys: take the outermost
  // object and check it before trusting it
  const json = content?.slice(content.indexOf("{"), content.lastIndexOf("}") + 1);
  let parsed: z.infer<typeof sectionSchema> | null = null;
  try {
    const result = sectionSchema.safeParse(JSON.parse(json || ""));
    if (result.success) parsed = result.data;
  } catch {
    // Not JSON at all: handled below with the same message
  }
  if (!parsed) {
    console.error("Event analysis came back in an unexpected shape", content);
    throw new AnalysisError(
      "The AI service returned an answer we couldn't read. Try again.",
      502,
    );
  }

  return {
    model,
    sections: {
      summary: parsed.summary,
      size: parsed.size,
      demographics: parsed.demographics ?? null,
      revenue: parsed.revenue ?? null,
    },
  };
}
