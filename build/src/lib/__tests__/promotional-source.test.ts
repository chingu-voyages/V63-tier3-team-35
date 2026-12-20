import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { totalBySource } from "@/components/results/hooks/usePromotionalSource";

describe("totalBySource", () => {
  it("adds events together, one row per source in a fixed order", () => {
    const rows = totalBySource({
      a: {
        bySource: {
          EMAIL: { registered: 10, checkedIn: 7 },
          UNKNOWN: { registered: 3, checkedIn: 1 },
        },
      },
      b: {
        bySource: {
          EMAIL: { registered: 5, checkedIn: 5 },
          REFERRAL: { registered: 2, checkedIn: 0 },
        },
      },
    });
    assert.deepEqual(rows, [
      { channel: "EMAIL", registered: 15, attended: 12 },
      { channel: "SOCIAL_MEDIA", registered: 0, attended: 0 },
      { channel: "REFERRAL", registered: 2, attended: 0 },
      { channel: "WEBSITE", registered: 0, attended: 0 },
      { channel: "OTHER", registered: 0, attended: 0 },
      { channel: "UNKNOWN", registered: 3, attended: 1 },
    ]);
  });

  it("always has an Unknown row, even when every source was recorded", () => {
    const rows = totalBySource({
      a: { bySource: { WEBSITE: { registered: 1, checkedIn: 1 } } },
    });
    assert.deepEqual(rows.at(-1), {
      channel: "UNKNOWN",
      registered: 0,
      attended: 0,
    });
  });

  it("counts a source it has no label for as Unknown", () => {
    const rows = totalBySource({
      a: { bySource: { BILLBOARD: { registered: 4, checkedIn: 2 } } },
    });
    assert.deepEqual(rows.at(-1), {
      channel: "UNKNOWN",
      registered: 4,
      attended: 2,
    });
  });

  it("is empty when nobody has registered", () => {
    assert.deepEqual(totalBySource({}), []);
    assert.deepEqual(totalBySource({ a: { bySource: {} } }), []);
  });
});
