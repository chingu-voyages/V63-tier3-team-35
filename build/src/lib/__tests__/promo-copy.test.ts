import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { AiServiceError } from "@/lib/ai-config/json-completion";
import {
  buildPromoRequest,
  parsePromoBrief,
  parsePromoCopy,
  writePromoCopy,
} from "@/lib/promo-copy";
import {
  confirmedDetails,
  missingDetails,
  missingFromText,
  otherDatesInText,
  withConfirmedDetails,
  type PromoBrief,
} from "@/lib/promo-details";

/**
 * Run with `pnpm test`. The AI service is mocked, so this needs no database,
 * no network and no API key.
 *
 * `pnpm test:ai` runs the last block instead: the same event and brief sent
 * to the real model, using the key in .env. It spends a few free requests.
 */

const LIVE = process.env.LIVE_AI === "1";

const EVENT = {
  name: "Mock Winter Demo Day",
  date: "2027-12-10",
  startTime: "18:00",
  endTime: "20:30",
  timezone: "Africa/Lagos",
  location: "Lagos Founders Hub, Yaba",
  description: "Ten startups pitch to a room of investors and mentors.",
  registrationUrl: "https://example.com/register/winter-demo-day",
  ticketPrice: null,
  currency: null,
};

const BRIEF: PromoBrief = {
  targetAudience: "Early-stage founders in Lagos",
  purpose: "Fill the room for our winter demo day",
  tone: "friendly",
  callToAction: "Reserve your seat today",
};

const DETAILS = confirmedDetails(EVENT);
const GOOD_BODY = `Join us on Fri, 10 Dec 2027 at 18:00–20:30 (Africa/Lagos) at Lagos Founders Hub, Yaba.\n\nReserve your seat today: https://example.com/register/winter-demo-day`;

describe("missingDetails", () => {
  it("finds nothing missing on a complete event", () => {
    assert.deepEqual(missingDetails(EVENT), []);
  });

  it("asks for the registration link when there is none", () => {
    assert.deepEqual(missingDetails({ ...EVENT, registrationUrl: null }), [
      "registrationLink",
    ]);
    assert.deepEqual(missingDetails({ ...EVENT, registrationUrl: "  " }), [
      "registrationLink",
    ]);
  });

  it("does not accept a link that is not http(s)", () => {
    assert.deepEqual(
      missingDetails({ ...EVENT, registrationUrl: "javascript:alert(1)" }),
      ["registrationLink"],
    );
  });

  it("asks for a blank location or time", () => {
    assert.deepEqual(
      missingDetails({ ...EVENT, location: " ", startTime: "" }),
      ["time", "location"],
    );
  });
});

describe("missingFromText", () => {
  it("accepts copy that states all four details", () => {
    assert.deepEqual(missingFromText(GOOD_BODY, DETAILS), []);
  });

  it("accepts the date and time in other common wordings", () => {
    for (const text of [
      "December 10th, 6 PM",
      "10 December 2027 from 6:00 p.m.",
      "Dec 10 at 6pm",
      "2027-12-10, 18:00",
    ])
      assert.deepEqual(
        missingFromText(text, DETAILS).filter(
          (key) => key === "date" || key === "time",
        ),
        [],
        text,
      );
  });

  it("notices a wrong date or time", () => {
    const wrong = GOOD_BODY.replace("10 Dec", "11 Dec").replace(
      "18:00",
      "19:00",
    );
    assert.deepEqual(missingFromText(wrong, DETAILS), ["date", "time"]);
    // "6 AM" is not 18:00, and the 10 in "10:00" is not the day
    assert.ok(missingFromText("Dec 12, 6 AM", DETAILS).includes("time"));
    assert.ok(missingFromText("December, 10:00", DETAILS).includes("date"));
  });

  it("notices a changed location or link", () => {
    assert.deepEqual(
      missingFromText(
        GOOD_BODY.replace("Yaba", "Ikeja").replace("winter-demo-day", "x"),
        DETAILS,
      ),
      ["location", "registrationLink"],
    );
  });

  it("ignores case and line breaks in the location", () => {
    assert.deepEqual(
      missingFromText(
        GOOD_BODY.replace("Lagos Founders Hub, Yaba", "LAGOS FOUNDERS HUB,\nYABA"),
        DETAILS,
      ),
      [],
    );
  });
});

describe("otherDatesInText", () => {
  it("finds nothing in copy that only states the event's date", () => {
    for (const text of [
      GOOD_BODY,
      "Join us on Friday, 10 December 2027 at 18:00.",
      "December 10th, 2027 from 6 PM",
      "Doors open at 18:00 on the 10th of Dec.",
    ])
      assert.deepEqual(otherDatesInText(text, EVENT.date), [], text);
  });

  it("points out any other date, as it was written", () => {
    assert.deepEqual(
      otherDatesInText(
        "Now on 12 December! Register by Dec 5th. See you Fri, 10 Dec 2027.",
        EVENT.date,
      ),
      ["12 December", "Dec 5th"],
    );
  });

  it("does not mistake a time or a count for a date", () => {
    assert.deepEqual(
      otherDatesInText(
        "In December 18:00 sharp. May 100 founders join us. 2027 Dec edition.",
        EVENT.date,
      ),
      [],
    );
  });
});

describe("withConfirmedDetails", () => {
  it("leaves complete copy alone", () => {
    const copy = { emailBody: GOOD_BODY, socialCaption: GOOD_BODY };
    assert.deepEqual(withConfirmedDetails(copy, DETAILS), copy);
  });

  it("adds whichever details the copy left out, in their confirmed form", () => {
    const fixed = withConfirmedDetails(
      {
        emailBody: "Come along on Fri, 10 Dec 2027 at 18:00. It will be great.",
        socialCaption: "Demo day is coming!",
      },
      DETAILS,
    );
    assert.match(fixed.emailBody, /^Come along/);
    assert.match(fixed.emailBody, /\nLocation: Lagos Founders Hub, Yaba/);
    assert.match(
      fixed.emailBody,
      /\nRegister: https:\/\/example\.com\/register\/winter-demo-day$/,
    );
    assert.doesNotMatch(fixed.emailBody, /\nDate:/);
    assert.deepEqual(missingFromText(fixed.emailBody, DETAILS), []);
    assert.deepEqual(missingFromText(fixed.socialCaption, DETAILS), []);
  });
});

describe("parsePromoBrief", () => {
  it("accepts a full brief and trims it", () => {
    assert.deepEqual(
      parsePromoBrief({ ...BRIEF, purpose: `  ${BRIEF.purpose} ` }).data,
      BRIEF,
    );
  });

  it("names every field that is missing or invalid", () => {
    const { errors } = parsePromoBrief({ tone: "sarcastic" });
    assert.deepEqual(Object.keys(errors ?? {}).sort(), [
      "callToAction",
      "purpose",
      "targetAudience",
      "tone",
    ]);
  });

  it("refuses text that is too long", () => {
    const { errors } = parsePromoBrief({
      ...BRIEF,
      targetAudience: "a".repeat(201),
    });
    assert.ok(errors?.targetAudience);
  });
});

describe("parsePromoCopy", () => {
  it("keeps the organizer's wording and flattens the subject to one line", () => {
    assert.deepEqual(
      parsePromoCopy({
        emailSubject: "Join\nus",
        emailBody: " Line one\n\nLine two ",
        socialCaption: "See you there",
      }).data,
      {
        emailSubject: "Join us",
        emailBody: "Line one\n\nLine two",
        socialCaption: "See you there",
      },
    );
  });

  it("refuses an empty piece", () => {
    const { errors } = parsePromoCopy({ emailSubject: "x", emailBody: " " });
    assert.deepEqual(Object.keys(errors ?? {}).sort(), [
      "emailBody",
      "socialCaption",
    ]);
  });
});

describe("writePromoCopy with a mocked AI service", { skip: LIVE }, () => {
  type SentRequest = { messages: { role: string; content: string }[] };
  let respond: () => Response;
  let requests: SentRequest[] = [];

  const completion = (content: unknown) =>
    Response.json({
      id: "gen-mock",
      object: "chat.completion",
      model: "mock/model",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: { role: "assistant", content: JSON.stringify(content) },
        },
      ],
    });

  before(() => {
    process.env.OPENROUTER_API_KEY = "mock-key";
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      requests.push(JSON.parse(String(init?.body)));
      return respond();
    }) as typeof fetch;
  });

  it("sends the confirmed details and the brief, and nothing else", async () => {
    requests = [];
    respond = () =>
      completion({
        emailSubject: "Join us",
        emailBody: GOOD_BODY,
        socialCaption: GOOD_BODY,
      });
    await writePromoCopy(EVENT, BRIEF);
    assert.equal(requests.length, 1);
    const sent = JSON.parse(requests[0].messages[1].content);
    assert.deepEqual(sent, buildPromoRequest(EVENT, BRIEF));
    assert.deepEqual(sent.event, {
      name: "Mock Winter Demo Day",
      date: "Fri, 10 Dec 2027",
      time: "18:00–20:30 (Africa/Lagos)",
      location: "Lagos Founders Hub, Yaba",
      registrationLink: "https://example.com/register/winter-demo-day",
      ticketPrice: "Free",
      description: "Ten startups pitch to a room of investors and mentors.",
    });
    assert.equal(sent.brief.tone, "Friendly");
    assert.equal(sent.currentDraft, undefined);
  });

  it("returns complete copy untouched", async () => {
    respond = () =>
      completion({
        emailSubject: "Join us",
        emailBody: GOOD_BODY,
        socialCaption: GOOD_BODY,
      });
    assert.deepEqual(await writePromoCopy(EVENT, BRIEF), {
      emailSubject: "Join us",
      emailBody: GOOD_BODY,
      socialCaption: GOOD_BODY,
    });
  });

  it("restores details the model dropped or got wrong", async () => {
    respond = () =>
      completion({
        emailSubject: "Join us",
        emailBody: "See you on 11 December at 7pm at the hub! Sign up soon.",
        socialCaption: "Big night ahead. Don't miss it!",
      });
    const copy = await writePromoCopy(EVENT, BRIEF);
    assert.deepEqual(missingFromText(copy.emailBody, DETAILS), []);
    assert.deepEqual(missingFromText(copy.socialCaption, DETAILS), []);
    assert.ok(copy.emailBody.includes("Date: Fri, 10 Dec 2027"));
    assert.ok(copy.emailBody.includes("Time: 18:00–20:30 (Africa/Lagos)"));
  });

  it("sends the current draft and the change request for a revision", async () => {
    requests = [];
    respond = () =>
      completion({
        emailSubject: "Join us",
        emailBody: GOOD_BODY,
        socialCaption: GOOD_BODY,
      });
    const current = {
      emailSubject: "Old subject",
      emailBody: "Old body",
      socialCaption: "Old caption",
    };
    await writePromoCopy(EVENT, BRIEF, { current, request: "Make it shorter" });
    const sent = JSON.parse(requests[0].messages[1].content);
    assert.deepEqual(sent.currentDraft, current);
    assert.equal(sent.changeRequest, "Make it shorter");
    // The facts go along every time, so a revision cannot drift from them
    assert.equal(sent.event.date, "Fri, 10 Dec 2027");
  });

  it("rejects an answer with a piece missing", async () => {
    respond = () => completion({ emailSubject: "Only this" });
    await assert.rejects(
      writePromoCopy(EVENT, BRIEF),
      (error) => error instanceof AiServiceError && error.status === 502,
    );
  });

  it("reports a rate limit as busy", async () => {
    respond = () =>
      Response.json({ error: { message: "limit", code: 429 } }, { status: 429 });
    await assert.rejects(
      writePromoCopy(EVENT, BRIEF),
      (error) => error instanceof AiServiceError && error.status === 429,
    );
  });
});

describe("writePromoCopy against the real model", { skip: !LIVE }, () => {
  it("writes copy that states the confirmed details", { timeout: 120_000 }, async () => {
    const raw = await writePromoCopy(EVENT, BRIEF);
    console.log(JSON.stringify(raw, null, 2));
    assert.ok(raw.emailSubject.length > 5);
    assert.ok(raw.emailBody.length > 100);
    assert.deepEqual(missingFromText(raw.emailBody, DETAILS), []);
    assert.deepEqual(missingFromText(raw.socialCaption, DETAILS), []);
  });

  it("revises a draft on request and keeps the details", { timeout: 240_000 }, async () => {
    const first = await writePromoCopy(EVENT, BRIEF);
    const second = await writePromoCopy(EVENT, BRIEF, {
      current: first,
      request: "Make it shorter",
    });
    console.log(JSON.stringify(second, null, 2));
    assert.deepEqual(missingFromText(second.emailBody, DETAILS), []);
    assert.ok(
      second.emailBody.length < first.emailBody.length,
      "the revision was not shorter",
    );
  });
});
