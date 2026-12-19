import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

// No DATABASE_URL: lib/db serves the in-memory dataset, nothing real is read
process.env.DATABASE_URL = "";

type Usage = typeof import("../guest-usage");
type Db = typeof import("../db");
let usage: Usage;
let db: Db;

const EVENT = {
  eventType: "NETWORKING",
  date: "2020-03-01",
  startTime: "18:00",
  endTime: "21:00",
  timezone: "UTC",
  location: "Lagos",
  description: "Done.",
  expectedAttendance: 20,
  isPublic: false,
};

async function workspace(isGuest: boolean, events: number, analysed: number) {
  const organization = await db.prisma.organization.create({
    data: { name: "Test", isGuest },
  });
  const ids: string[] = [];
  for (let i = 0; i < events; i += 1) {
    const event = await db.prisma.event.create({
      data: {
        ...EVENT,
        name: `Event ${i}`,
        organizationId: organization.id,
      } as never,
    });
    ids.push(event.id);
    if (i < analysed) {
      const row = { eventId: event.id, model: "test", result: {} };
      await db.prisma.eventAnalysis.upsert({
        where: { eventId: event.id },
        create: row as never,
        update: row as never,
      });
    }
  }
  return { id: organization.id, events: ids };
}

before(async () => {
  usage = await import("../guest-usage");
  db = await import("../db");
});

describe("guest event limit", () => {
  test("an empty guest workspace may create its event", async () => {
    const guest = await workspace(true, 0, 0);
    assert.equal(await usage.guestEventLimitReached(guest.id), false);
  });

  test("a guest workspace that has one may not create another", async () => {
    const guest = await workspace(true, 1, 0);
    assert.equal(await usage.guestEventLimitReached(guest.id), true);
  });

  test("an account's workspace is never limited", async () => {
    const account = await workspace(false, 5, 0);
    assert.equal(await usage.guestEventLimitReached(account.id), false);
  });
});

describe("guest analysis limit", () => {
  test("the first two events can be analyzed", async () => {
    const guest = await workspace(true, 3, 1);
    const [, second] = guest.events;
    assert.equal(await usage.guestAnalysisLimitReached(guest.id, second), false);
  });

  test("a third event is refused", async () => {
    const guest = await workspace(true, 3, 2);
    const [, , third] = guest.events;
    assert.equal(await usage.guestAnalysisLimitReached(guest.id, third), true);
  });

  test("an event already analyzed can be run again", async () => {
    const guest = await workspace(true, 3, 2);
    const [first] = guest.events;
    assert.equal(await usage.guestAnalysisLimitReached(guest.id, first), false);
  });

  test("an account's workspace is never limited", async () => {
    const account = await workspace(false, 4, 3);
    const [, , , fourth] = account.events;
    assert.equal(
      await usage.guestAnalysisLimitReached(account.id, fourth),
      false,
    );
  });
});
