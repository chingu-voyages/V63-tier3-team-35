import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  AnalysisError,
  buildEventMetrics,
  writeEventAnalysis,
} from "@/lib/event-analysis";
import {
  demoDay,
  emptyEvent,
  mockEvents,
  training,
  workshop,
} from "./event-analysis.mocks";

/**
 * Run with `pnpm test`. The events, the attendees and the AI service are all
 * mocked, so this needs no database, no network and no API key.
 *
 * `pnpm test:ai` runs the last block as well: the same mock events sent to
 * the real model, using the key in .env. It spends a few free requests.
 */

const LIVE = process.env.LIVE_AI === "1";

describe("buildEventMetrics", () => {
  it("counts registrations, check-ins and the attendance rate", () => {
    const { size } = buildEventMetrics(demoDay.event, demoDay.attendees);
    assert.equal(size.registrations, 140);
    assert.equal(size.checkIns, 96);
    assert.equal(size.attendanceRatePercent, 69); // 96 / 140 = 68.57%
    assert.equal(size.expectedAttendance, 120);
    assert.equal(size.targetAttendance, 150);
  });

  it("says how far check-ins are below, above or level with expected", () => {
    const of = (mock: typeof workshop) =>
      buildEventMetrics(mock.event, mock.attendees).size.checkInsVsExpected;
    assert.deepEqual(of(demoDay), { difference: 24, direction: "below" });
    assert.deepEqual(of(workshop), { difference: 8, direction: "above" });
    assert.deepEqual(of(training), { difference: 0, direction: "equal" });
  });

  it("treats a target of zero as no target", () => {
    const { size } = buildEventMetrics(workshop.event, workshop.attendees);
    assert.equal(size.targetAttendance, null);
  });

  it("groups roles beside the organizer's own estimates", () => {
    const { demographics } = buildEventMetrics(
      demoDay.event,
      demoDay.attendees,
    );
    assert.ok(demographics);
    const role = (label: string) =>
      demographics.byRole.find((row) => row.label === label);
    // 140 attendees dealt over six slots (23 rounds and two over): the two
    // founder slots get 48, the unrecorded slot 23
    assert.deepEqual(role("Founders"), {
      label: "Founders",
      registered: 48,
      checkedIn: 32,
      expected: 40,
    });
    assert.equal(role("Investors")?.expected, 30);
    assert.equal(role("Mentors")?.expected, null);
    assert.equal(role("Not recorded")?.registered, 23);
    // Nobody registered as "Other" and no estimate was given: left out
    assert.equal(role("Other"), undefined);
    assert.equal(
      demographics.byRole.reduce((sum, row) => sum + row.registered, 0),
      140,
    );
  });

  it("merges city spellings, keeps the top six and folds the rest", () => {
    const { demographics } = buildEventMetrics(
      demoDay.event,
      demoDay.attendees,
    );
    assert.ok(demographics);
    const labels = demographics.byCity.map((row) => row.label);
    assert.equal(labels[0], "Lagos"); // "Lagos", "lagos" and " Lagos " as one
    assert.equal(labels.filter((l) => /lagos/i.test(l)).length, 1);
    assert.equal(labels.length, 8); // six cities + "Other cities" + unknown
    assert.deepEqual(labels.slice(-2), ["Other cities", "Not recorded"]);
    assert.equal(
      demographics.byCity.reduce((sum, row) => sum + row.registered, 0),
      140,
    );
    assert.equal(
      demographics.byCity.reduce((sum, row) => sum + row.checkedIn, 0),
      96,
    );
  });

  it("has no demographics when no role or city was recorded", () => {
    const metrics = buildEventMetrics(training.event, training.attendees);
    assert.equal(metrics.demographics, null);
  });

  it("works out revenue from registrations without float drift", () => {
    assert.deepEqual(
      buildEventMetrics(training.event, training.attendees).revenue,
      { ticketPrice: 19.99, currency: "USD", ticketsSold: 3, total: 59.97 },
    );
    assert.equal(
      buildEventMetrics(demoDay.event, demoDay.attendees).revenue?.total,
      700_000,
    );
  });

  it("has no revenue for a free event", () => {
    const metrics = buildEventMetrics(workshop.event, workshop.attendees);
    assert.equal(metrics.revenue, null);
  });

  it("copes with an event nobody registered for", () => {
    const metrics = buildEventMetrics(emptyEvent.event, emptyEvent.attendees);
    assert.equal(metrics.size.registrations, 0);
    assert.equal(metrics.size.attendanceRatePercent, null);
    assert.deepEqual(metrics.size.checkInsVsExpected, {
      difference: 25,
      direction: "below",
    });
    assert.equal(metrics.demographics, null);
    assert.equal(metrics.revenue, null);
  });

  it("never includes a name, email or company", () => {
    for (const mock of Object.values(mockEvents)) {
      const sent = JSON.stringify(
        buildEventMetrics(mock.event, mock.attendees),
      );
      for (const { user } of mock.attendees) {
        assert.ok(!sent.includes(user.fullName), `leaked ${user.fullName}`);
        assert.ok(!sent.includes(user.email), `leaked ${user.email}`);
        if (user.company)
          assert.ok(!sent.includes(user.company), `leaked ${user.company}`);
      }
      assert.ok(!sent.includes("@"), "something email-shaped was sent");
    }
  });
});

describe("writeEventAnalysis with a mocked AI service", { skip: LIVE }, () => {
  // What the fake service does with the next request. The OpenAI client
  // keeps hold of `fetch` when it is first built, so the fake is installed
  // once, before anything asks for an analysis, and swapped out per test.
  type SentRequest = {
    model: string;
    models: string[];
    response_format: unknown;
    messages: { role: string; content: string }[];
  };
  let respond: (body: SentRequest) => Response;
  let requests: SentRequest[] = [];

  const completion = (content: string, model = "mock/model") =>
    Response.json({
      id: "gen-mock",
      object: "chat.completion",
      model,
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: { role: "assistant", content },
        },
      ],
    });

  before(() => {
    process.env.OPENROUTER_API_KEY = "mock-key";
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      requests.push(body);
      return respond(body);
    }) as typeof fetch;
  });

  const metricsOf = (mock: typeof workshop) =>
    buildEventMetrics(mock.event, mock.attendees);

  it("returns all four sections for an event that has all the data", async () => {
    requests = [];
    respond = () =>
      completion(
        JSON.stringify({
          summary: "It fell short.",
          size: "96 of 140 came.",
          demographics: "Mostly founders from Lagos.",
          revenue: "NGN 700000.",
        }),
        "google/gemma-4-31b-it:free",
      );
    const result = await writeEventAnalysis(metricsOf(demoDay));
    assert.deepEqual(result.sections, {
      summary: "It fell short.",
      size: "96 of 140 came.",
      demographics: "Mostly founders from Lagos.",
      revenue: "NGN 700000.",
    });
    assert.equal(result.model, "google/gemma-4-31b-it:free");
  });

  it("sends the model only the grouped counts", async () => {
    requests = [];
    respond = () => completion('{"summary":"a","size":"b"}');
    const metrics = metricsOf(emptyEvent);
    await writeEventAnalysis(metrics);
    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.equal(request.model, "google/gemma-4-31b-it:free");
    assert.equal(request.models[0], request.model);
    assert.ok(request.models.length <= 3, "OpenRouter allows three models");
    assert.deepEqual(request.response_format, { type: "json_object" });
    assert.deepEqual(JSON.parse(request.messages[1].content), metrics);
  });

  it("only asks for the sections the event has data for", async () => {
    requests = [];
    respond = () => completion('{"summary":"a","size":"b","revenue":"c"}');
    const result = await writeEventAnalysis(metricsOf(training));
    const prompt = requests[0].messages[0].content;
    assert.match(prompt, /"revenue"/);
    assert.doesNotMatch(prompt, /"demographics"/);
    assert.equal(result.sections.demographics, null);
    assert.equal(result.sections.revenue, "c");
  });

  it("reads JSON wrapped in a code fence", async () => {
    respond = () =>
      completion('```json\n{"summary":"a","size":"b"}\n```');
    const result = await writeEventAnalysis(metricsOf(emptyEvent));
    assert.equal(result.sections.summary, "a");
  });

  it("rejects an answer with a section missing", async () => {
    respond = () => completion('{"summary":"only this"}');
    await assert.rejects(
      writeEventAnalysis(metricsOf(emptyEvent)),
      (error) => error instanceof AnalysisError && error.status === 502,
    );
  });

  it("rejects an answer that is not JSON", async () => {
    respond = () => completion("Sorry, I can't help with that.");
    await assert.rejects(
      writeEventAnalysis(metricsOf(emptyEvent)),
      (error) => error instanceof AnalysisError && error.status === 502,
    );
  });

  it("reports a rate limit as busy", async () => {
    respond = () =>
      Response.json(
        { error: { message: "Provider returned error", code: 429 } },
        { status: 429 },
      );
    await assert.rejects(
      writeEventAnalysis(metricsOf(emptyEvent)),
      (error) =>
        error instanceof AnalysisError &&
        error.status === 429 &&
        /busy/.test(error.message),
    );
  });

  it("reports any other failure as unreachable", async () => {
    respond = () =>
      Response.json({ error: { message: "boom" } }, { status: 500 });
    await assert.rejects(
      writeEventAnalysis(metricsOf(emptyEvent)),
      (error) => error instanceof AnalysisError && error.status === 502,
    );
  });
});

describe("writeEventAnalysis against the real model", { skip: !LIVE }, () => {
  for (const [name, mock] of Object.entries(mockEvents)) {
    it(`analyses ${name}`, { timeout: 120_000 }, async () => {
      const metrics = buildEventMetrics(mock.event, mock.attendees);
      const { sections, model } = await writeEventAnalysis(metrics);
      console.log(`\n${mock.event.name} (answered by ${model})`);
      console.log(JSON.stringify(sections, null, 2));

      assert.ok(sections.summary.length > 20);
      assert.ok(sections.size.length > 20);
      assert.equal(sections.demographics === null, metrics.demographics === null);
      assert.equal(sections.revenue === null, metrics.revenue === null);
      // The headline figures must be quoted, not paraphrased away
      const text = Object.values(sections).join(" ").replaceAll(",", "");
      assert.ok(text.includes(String(metrics.size.registrations)));
      assert.ok(text.includes(String(metrics.size.checkIns)));
      if (metrics.revenue)
        assert.ok(text.includes(String(metrics.revenue.total)));
    });
  }
});
