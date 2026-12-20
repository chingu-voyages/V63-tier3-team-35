import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  Prisma,
  PrismaClient,
  EventType,
  EventStatus,
  AttendeeRole,
  Gender,
  PromoSourceCode,
} from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { EXPECTED_ROLE_FIELDS } from "@/lib/event-format";
import { GUEST_SESSION_COOKIE } from "@/lib/session-cookie";
import { createJsonDbClient, type JsonDbClient } from "./json-store";

/**
 * The calls the routes use, satisfied by both PrismaClient and the dev JSON
 * store
 */
type DbClient = Pick<
  PrismaClient,
  | "organizationSession"
  | "organization"
  | "event"
  | "user"
  | "attendee"
  | "checkIn"
  | "eventAnalysis"
  | "promoDraft"
  | "$transaction"
>;

/**
 * Dev fallback: with no DATABASE_URL outside production, requests are served
 * from seed-db.json via json-store.ts. Always false in production.
 */
export const usingJsonStore =
  !process.env.DATABASE_URL && process.env.NODE_ENV !== "production";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  jsonDbClient?: JsonDbClient;
};

export const prisma: DbClient = usingJsonStore
  ? ((globalForPrisma.jsonDbClient ??=
      createJsonDbClient()) as unknown as DbClient)
  : ((globalForPrisma.prisma ??= new PrismaClient()) as unknown as DbClient);

const cookieName = GUEST_SESSION_COOKIE;
const sessionLength = 30 * 24 * 60 * 60 * 1000;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function databaseUnavailable() {
  return process.env.DATABASE_URL || usingJsonStore
    ? null
    : jsonError("Set DATABASE_URL to use the API.", 503);
}

export function rejectCrossOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin && new URL(origin).origin !== new URL(request.url).origin
    ? jsonError("Cross-origin request not allowed.", 403)
    : null;
}

export async function requireOrganization() {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (!token) return null;

  const session = await prisma.organizationSession.findUnique({
    where: { tokenHash: hash(token) },
    select: { organizationId: true, expiresAt: true },
  });
  if (!session || session.expiresAt < new Date()) {
    if (session)
      await prisma.organizationSession.delete({
        where: { tokenHash: hash(token) },
      });
    store.delete(cookieName);
    return null;
  }
  return session.organizationId;
}

export async function createGuestSession(name: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionLength);
  const organization = await prisma.organization.create({
    data: {
      name,
      isGuest: true,
      sessions: { create: { tokenHash: hash(token), expiresAt } },
    },
    select: { id: true, name: true, isGuest: true, createdAt: true },
  });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    expires: expiresAt,
  });
  return organization;
}

export async function revokeGuestSession() {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (token)
    await prisma.organizationSession.deleteMany({
      where: { tokenHash: hash(token) },
    });
  store.delete(cookieName);
}

export function handleDatabaseError(error: unknown) {
  // Matches both Prisma's known request error and the dev JsonDbError: both
  // carry a P-prefixed `.code`
  const code = (error as { code?: string } | null | undefined)?.code;
  if (code === "P2002") return jsonError("Record already exists.", 409);
  if (code === "P2025") return jsonError("Record not found.", 404);
  if (code && ["P1001", "P1002", "P1003"].includes(code))
    return jsonError("Database unavailable.", 503);
  if (error instanceof Prisma.PrismaClientInitializationError)
    return jsonError("Database unavailable.", 503);
  return jsonError("Request failed.", 500);
}

export async function readJson(
  request: Request,
): Promise<Record<string, any> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? body
      : null;
  } catch {
    return null;
  }
}

/**
 * Validates the scalar Event fields from a request body. `organizationId` is
 * never read from it: the route sets it from the session.
 */
export function parseEventInput(body: Record<string, any>, partial = false) {
  const data: Record<string, any> = {};
  const errors: string[] = [];
  const required = [
    "name",
    "date",
    "startTime",
    "endTime",
    "location",
    "description",
  ];
  for (const key of required) {
    if (partial && body[key] === undefined) continue;
    if (typeof body[key] !== "string" || !body[key].trim())
      errors.push(`${key} is required`);
    else data[key] = body[key].trim();
  }
  for (const key of ["timezone", "currency", "registrationUrl"]) {
    if (body[key] !== undefined && body[key] !== null)
      data[key] = String(body[key]).trim();
    else if (body[key] === null) data[key] = null;
  }
  for (const key of ["expectedAttendance", "targetAttendance"]) {
    if (body[key] === undefined) {
      if (key === "expectedAttendance" && !partial)
        errors.push(`${key} is required`);
    } else if (!Number.isInteger(body[key]) || body[key] < 0)
      errors.push(`${key} must be a non-negative integer`);
    else data[key] = body[key];
  }
  for (const { key } of EXPECTED_ROLE_FIELDS) {
    if (body[key] === undefined) continue;
    if (body[key] !== null && (!Number.isInteger(body[key]) || body[key] < 0))
      errors.push(`${key} must be a non-negative integer or null`);
    else data[key] = body[key];
  }
  if (body.eventType !== undefined) {
    if (!Object.values(EventType).includes(body.eventType))
      errors.push("Invalid eventType");
    else data.eventType = body.eventType;
  }
  if (body.status !== undefined) {
    if (!Object.values(EventStatus).includes(body.status))
      errors.push("Invalid status");
    else data.status = body.status;
  }
  if (body.isPublic === undefined) {
    if (!partial) errors.push("isPublic is required");
  } else if (typeof body.isPublic !== "boolean") {
    errors.push("isPublic must be a boolean");
  } else {
    data.isPublic = body.isPublic;
  }
  if (body.ticketPrice !== undefined) {
    if (
      body.ticketPrice !== null &&
      (typeof body.ticketPrice !== "number" || body.ticketPrice < 0)
    )
      errors.push("Invalid ticketPrice");
    else data.ticketPrice = body.ticketPrice;
  }

  if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date))
    errors.push("date must use YYYY-MM-DD");
  if (data.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.startTime))
    errors.push("startTime must use HH:mm");
  if (data.endTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.endTime))
    errors.push("endTime must use HH:mm");
  if (data.startTime && data.endTime && data.endTime <= data.startTime)
    errors.push("endTime must be after startTime");
  return { data, errors };
}

// The same limits the attendee form shows (see attendees/actions.ts)
const MIN_AGE = 1;
const MAX_AGE = 120;

/**
 * An attendee in a request body is flat: User fields (the person) plus
 * Attendee fields (their registration)
 */
export function parseAttendeeInput(body: Record<string, any>, partial = false) {
  const data: Record<string, any> = {};
  const errors: string[] = [];
  if (!partial || body.fullName !== undefined) {
    if (typeof body.fullName !== "string" || !body.fullName.trim())
      errors.push("fullName is required");
    else data.fullName = body.fullName.trim();
  }
  for (const key of ["email", "company", "city"]) {
    if (body[key] !== undefined)
      data[key] = body[key] === null ? null : String(body[key]).trim();
  }
  if (body.age !== undefined) {
    if (
      body.age !== null &&
      (!Number.isInteger(body.age) || body.age < MIN_AGE || body.age > MAX_AGE)
    )
      errors.push(`age must be a whole number from ${MIN_AGE} to ${MAX_AGE}`);
    else data.age = body.age;
  }
  if (body.gender !== undefined) {
    if (body.gender !== null && !Object.values(Gender).includes(body.gender))
      errors.push("Invalid gender");
    else data.gender = body.gender;
  }
  if (body.promoSourceOther !== undefined)
    data.promoSourceOther =
      body.promoSourceOther === null
        ? null
        : String(body.promoSourceOther).trim();
  if (body.attendeeRole !== undefined) {
    if (
      body.attendeeRole !== null &&
      !Object.values(AttendeeRole).includes(body.attendeeRole)
    )
      errors.push("Invalid attendeeRole");
    else data.attendeeRole = body.attendeeRole;
  }
  if (body.promoSourceCode !== undefined) {
    if (
      body.promoSourceCode !== null &&
      !Object.values(PromoSourceCode).includes(body.promoSourceCode)
    )
      errors.push("Invalid promoSourceCode");
    else data.promoSourceCode = body.promoSourceCode;
  }
  if (body.registrationId !== undefined) {
    if (typeof body.registrationId !== "string" || !body.registrationId.trim())
      errors.push("registrationId must be a string");
    else data.registrationId = body.registrationId.trim();
  }
  return { data, errors };
}

/**
 * A validated attendee, still flat. Attendee.userId is a plain column, not a
 * Prisma relation, so the User row is created first (see
 * createEventAttendees).
 */
export interface ValidatedAttendee {
  fullName: string;
  email: string | null;
  city: string | null;
  company: string | null;
  registrationId: string;
  attendeeRole: string | null | undefined;
  promoSourceCode: string | null | undefined;
  promoSourceOther: string | null | undefined;
}

/**
 * Validates the attendees of a POST /events body, generating a registrationId
 * where none was given
 */
export function parseEventAttendeesInput(body: Record<string, any>) {
  const errors: string[] = [];
  const attendees: ValidatedAttendee[] = [];

  if (body.attendees === undefined) return { attendees, errors };
  if (!Array.isArray(body.attendees)) {
    errors.push("attendees must be an array");
    return { attendees, errors };
  }

  body.attendees.forEach((raw: any, index: number) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push(`attendees[${index}] must be an object`);
      return;
    }
    const { data, errors: attendeeErrors } = parseAttendeeInput(raw);
    attendeeErrors.forEach((message) =>
      errors.push(`attendees[${index}]: ${message}`),
    );
    if (attendeeErrors.length) return;

    attendees.push({
      fullName: data.fullName,
      email: data.email ?? null,
      city: data.city ?? null,
      company: data.company ?? null,
      registrationId: data.registrationId ?? randomUUID(),
      attendeeRole: data.attendeeRole,
      promoSourceCode: data.promoSourceCode,
      promoSourceOther: data.promoSourceOther,
    });
  });

  return { attendees, errors };
}

/**
 * Creates each User row first, then the Attendee rows, since Attendee has no
 * Prisma relation to User
 */
export async function createEventAttendees(
  db: DbClient,
  attendees: ValidatedAttendee[],
) {
  const attendeeCreateInputs = [];
  for (const attendee of attendees) {
    const user = await db.user.create({
      data: {
        fullName: attendee.fullName,
        email: attendee.email,
        city: attendee.city,
        company: attendee.company,
      },
    });
    attendeeCreateInputs.push({
      userId: user.id,
      registrationId: attendee.registrationId,
      attendeeRole: attendee.attendeeRole,
      promoSourceCode: attendee.promoSourceCode,
      promoSourceOther: attendee.promoSourceOther,
    });
  }
  return attendeeCreateInputs;
}

/**
 * Attaches each attendee's User by id: it cannot come back from an `include`
 */
export async function attachAttendeeUsers(
  db: DbClient,
  attendees: Array<{ userId: string } & Record<string, unknown>>,
) {
  const userIds = [...new Set(attendees.map((a) => a.userId))];
  if (!userIds.length) return attendees.map((a) => ({ ...a, user: null }));
  const users = await db.user.findMany({ where: { id: { in: userIds } } });
  const usersById = new Map(users.map((u) => [u.id, u]));
  return attendees.map((a) => ({
    ...a,
    user: usersById.get(a.userId) ?? null,
  }));
}

/**
 * Adds `checkIn` to each attendee: the check-in row, or null when they have
 * not been checked in
 */
export async function attachCheckIns<T extends { id: string }>(
  db: DbClient,
  attendees: T[],
) {
  if (!attendees.length) return [];
  const checkIns = await db.checkIn.findMany({
    where: { attendeeId: { in: attendees.map((a) => a.id) } },
  });
  const byAttendeeId = new Map(checkIns.map((c) => [c.attendeeId, c]));
  return attendees.map((a) => ({
    ...a,
    checkIn: byAttendeeId.get(a.id) ?? null,
  }));
}

/**
 * Deletes a User and their registrations. The database cascades too; in dev
 * mode (JSON store) this is the only enforcement.
 */
export async function deleteUser(db: DbClient, userId: string) {
  return db.$transaction(async (tx) => {
    const { count: evictedAttendeeCount } = await tx.attendee.deleteMany({
      where: { userId },
    });
    const user = await tx.user.delete({ where: { id: userId } });
    return { user, evictedAttendeeCount };
  });
}
