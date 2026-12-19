import { useEffect, useState } from "react";
import type { SavedEventAnalysis } from "@/lib/event-analysis";
import type { AnalysisState } from "../types";
import { useSignupPrompt } from "@/components/workspace/SignupPrompt";
import { GUEST_LIMIT_CODE } from "@/lib/guest-limits";

const FALLBACK_ERROR =
  "We couldn't analyze this event. Your data wasn't changed. Try again in a few minutes.";

/**
 * The saved AI analysis of one completed event, and the action that
 * (re)creates it. Talks to /api/events/:id/analysis, which saves every
 * result with the event, so a reload shows the last one without asking again.
 *
 * Pass `owned` as false for events the workspace doesn't own: the hook then
 * stays idle and makes no requests (the API would refuse them anyway).
 */
export const useEventAnalysis = (eventId: string, owned: boolean) => {
  const [analysis, setAnalysis] = useState<SavedEventAnalysis | null>(null);
  const [state, setState] = useState<AnalysisState>(
    owned ? "checking" : "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const promptSignup = useSignupPrompt();

  const url = owned ? `/api/events/${eventId}/analysis` : null;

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
      // A guest out of analyses: not a failure, a prompt to sign up
      if (data?.code === GUEST_LIMIT_CODE) {
        setState(analysis ? "done" : "idle");
        promptSignup("analysis");
        return;
      }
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
