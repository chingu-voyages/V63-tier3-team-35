import { useEffect, useState } from "react";
import type { SavedEventAnalysis } from "@/lib/event-analysis";
import type { AnalysisState } from "../types";

const FALLBACK_ERROR =
  "We couldn't analyze this event. Your data wasn't changed. Try again in a few minutes.";

/**
 * The saved AI analysis of one completed event, and the action that
 * (re)creates it. Talks to /api/events/:id/analysis, which saves every
 * result with the event, so a reload shows the last one without asking again.
 *
 * Pass `organizationId` as null for events the workspace doesn't own: the
 * hook then stays idle and makes no requests.
 */
export const useEventAnalysis = (
  eventId: string,
  organizationId: string | null,
) => {
  const [analysis, setAnalysis] = useState<SavedEventAnalysis | null>(null);
  const [state, setState] = useState<AnalysisState>(
    organizationId ? "checking" : "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const url = organizationId
    ? `/api/events/${eventId}/analysis?orgId=${encodeURIComponent(organizationId)}`
    : null;

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        if (cancelled) return;
        // A failed look-up is not worth an error: analyzing still works
        const saved: SavedEventAnalysis | null = data?.analysis ?? null;
        setAnalysis(saved);
        // Don't knock a run that started meanwhile back to idle
        setState((current) =>
          current === "checking" ? (saved ? "done" : "idle") : current,
        );
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  async function analyze() {
    if (!url || state === "loading") return;
    setState("loading");
    setError(null);
    try {
      const res = await fetch(url, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.analysis) {
        setError(data?.error ?? FALLBACK_ERROR);
        setState("error");
        return;
      }
      setAnalysis(data.analysis);
      setState("done");
    } catch {
      setError(
        "We couldn't reach the server. Check your connection and try again.",
      );
      setState("error");
    }
  }

  // After a failed re-run `analysis` still holds the last saved result
  return { state, analysis, error, analyze };
};
