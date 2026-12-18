/**
 * Mock events and attendees for the event-analysis tests. Everything here is
 * made up and generated in a fixed order, so every run sees the same data.
 */

type MockAttendee = {
  attendeeRole: string | null;
  checkIn: { checkedInAt: string } | null;
  user: {
    fullName: string;
    email: string;
    city: string | null;
    company: string | null;
  };
};

const ROLES = ["FOUNDER", "INVESTOR", "MENTOR", "STUDENT", "OTHER"];

/**
 * `count` attendees, the first `checkedIn` of them checked in. Roles and
 * cities are dealt out in turn from the lists given; a null in a list leaves
 * that attendee's value unrecorded.
 */
function attendees(
  prefix: string,
  count: number,
  checkedIn: number,
  roles: Array<string | null> = ROLES,
  cities: Array<string | null> = ["Lagos"],
): MockAttendee[] {
  return Array.from({ length: count }, (_, i) => ({
    attendeeRole: roles[i % roles.length],
    checkIn: i < checkedIn ? { checkedInAt: "2026-11-20T17:05:00.000Z" } : null,
    user: {
      fullName: `${prefix} Person ${i + 1}`,
      email: `${prefix.toLowerCase()}.person${i + 1}@mock.example`,
      city: cities[i % cities.length],
      company: i % 3 === 0 ? `${prefix} Ventures ${i + 1}` : null,
    },
  }));
}

const baseEvent = {
  eventType: "OTHER",
  date: "2026-11-20",
  timezone: "Africa/Lagos",
  status: "COMPLETED",
  targetAttendance: 0,
  ticketPrice: null as number | null,
  currency: null as string | null,
};

/** Paid, fell short of expectations, eight cities, role estimates given */
export const demoDay = {
  event: {
    ...baseEvent,
    name: "Mock Lagos Demo Day",
    eventType: "DEMO_DAY",
    expectedAttendance: 120,
    targetAttendance: 150,
    expectedFounders: 40,
    expectedInvestors: 30,
    expectedMentors: null,
    expectedStudents: 20,
    expectedOthers: null,
    ticketPrice: 5000,
    currency: "NGN",
  },
  attendees: attendees(
    "Demo",
    140,
    96,
    ["FOUNDER", "FOUNDER", "INVESTOR", "MENTOR", "STUDENT", null],
    // "lagos" and " Lagos " must be counted with "Lagos"
    [
      "Lagos",
      "lagos",
      " Lagos ",
      "Abuja",
      "Accra",
      "Nairobi",
      "Kigali",
      "Cairo",
      "Kano",
      "Ibadan",
      null,
    ],
  ),
};

/** Free, beat expectations, no target set */
export const workshop = {
  event: {
    ...baseEvent,
    name: "Mock Pitch Workshop",
    eventType: "WORKSHOP",
    expectedAttendance: 30,
  },
  attendees: attendees("Workshop", 45, 38, ["FOUNDER", "STUDENT"], [
    "Abuja",
    "Lagos",
    "Abuja",
  ]),
};

/** Paid in a currency with cents, and nobody's role or city recorded */
export const training = {
  event: {
    ...baseEvent,
    name: "Mock Investor Training",
    eventType: "TRAINING",
    expectedAttendance: 3,
    ticketPrice: 19.99,
    currency: "USD",
  },
  attendees: attendees("Training", 3, 3, [null], [null]),
};

/** Completed with nobody registered */
export const emptyEvent = {
  event: {
    ...baseEvent,
    name: "Mock Mixer Nobody Came To",
    eventType: "NETWORKING",
    expectedAttendance: 25,
    targetAttendance: 30,
  },
  attendees: [] as MockAttendee[],
};

export const mockEvents = { demoDay, workshop, training, emptyEvent };
