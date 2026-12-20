import { useCallback, useEffect, useState } from "react";

export const SOURCE_LABELS: Record<string, string> = {
  EMAIL: "Email",
  SOCIAL_MEDIA: "Social media",
  REFERRAL: "Referral",
  WEBSITE: "Website",
  OTHER: "Other",
  UNKNOWN: "Unknown",
};

export type ChannelResult = {
  channel: string;
  registered: number;
  attended: number;
};

type Tally = { registered: number; checkedIn: number };
type StatsResponse = {
  stats?: Record<string, { bySource?: Record<string, Tally> }>;
};

/**
 * Adds up every event's `bySource` into one row per source, in the order of
 * SOURCE_LABELS. Every source gets a row, "Unknown" included, even at zero;
 * with no registrations at all the result is empty.
 */
export function totalBySource(
  stats: NonNullable<StatsResponse["stats"]>,
): ChannelResult[] {
  const totals = new Map<string, ChannelResult>(
    Object.keys(SOURCE_LABELS).map((channel) => [
      channel,
      { channel, registered: 0, attended: 0 },
    ]),
  );
  for (const event of Object.values(stats)) {
    for (const [source, tally] of Object.entries(event.bySource ?? {})) {
      // A code this page has no label for still counts, as "Unknown"
      const row = totals.get(source) ?? totals.get("UNKNOWN")!;
      row.registered += tally.registered;
      row.attended += tally.checkedIn;
    }
  }
  const rows = [...totals.values()];
  return rows.some((row) => row.registered > 0) ? rows : [];
}

/**
 * Turnout by promotional source across the workspace's completed events,
 * from /api/events/stats. `data` is null until the first answer arrives.
 */
export const usePromotionalSource = () => {
  const [data, setData] = useState<ChannelResult[] | null>(null);
  const [eventCount, setEventCount] = useState(0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/events/stats")
      .then((res) => {
        if (!res.ok) throw new Error(`Stats request failed: ${res.status}`);
        return res.json() as Promise<StatsResponse>;
      })
      .then(({ stats = {} }) => {
        if (cancelled) return;
        setData(totalBySource(stats));
        setEventCount(Object.keys(stats).length);
        setError(false);
      })
      .catch((reason) => {
        if (cancelled) return;
        console.error("Error fetching promotional source stats:", reason);
        setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setError(false);
    setAttempt((current) => current + 1);
  }, []);

  return { data, eventCount, error, retry };
};
