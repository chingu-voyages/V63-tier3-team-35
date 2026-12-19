"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { SavedEventAnalysis } from "@/lib/event-analysis";
import { useSignupPrompt } from "@/components/workspace/SignupPrompt";
import { GUEST_LIMIT_CODE } from "@/lib/guest-limits";

const formatGeneratedAt = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

function Lines() {
  return (
    <div className="animate-pulse space-y-2" aria-hidden="true">
      <div className="h-3 w-full rounded bg-muted" />
      <div className="h-3 w-11/12 rounded bg-muted" />
      <div className="h-3 w-2/3 rounded bg-muted" />
    </div>
  );
}

/**
 * The "Analyze event" action for a completed event, and the saved result.
 * Rendered only for the owning workspace: the API refuses everyone else.
 */
export function EventAnalysis({ eventId }: { eventId: string }) {
  const [analysis, setAnalysis] = useState<SavedEventAnalysis | null>(null);
  // "checking" covers the first look for a saved analysis, so the empty
  // state is not flashed at someone who already has one
  const [phase, setPhase] = useState<"checking" | "idle" | "analyzing">(
    "checking",
  );
  const [error, setError] = useState<string | null>(null);
  const promptSignup = useSignupPrompt();

  const url = `/api/events/${eventId}/analysis`;

  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        if (cancelled) return;
        // A failed look-up is not worth an error: analysing still works
        setAnalysis(data?.analysis ?? null);
        setPhase("idle");
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  async function analyze() {
    setPhase("analyzing");
    setError(null);
    try {
      const res = await fetch(url, { method: "POST" });
      const data = await res.json().catch(() => null);
      // A guest out of analyses: not a failure, a prompt to sign up
      if (data?.code === GUEST_LIMIT_CODE) promptSignup("analysis");
      else if (!res.ok || !data?.analysis)
        setError(
          data?.error ?? "We couldn't analyze this event. Please try again.",
        );
      else setAnalysis(data.analysis);
    } catch {
      setError(
        "We couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      setPhase("idle");
    }
  }

  const analyzing = phase === "analyzing";
  const sections = analysis
    ? [
        { title: "Summary", text: analysis.sections.summary },
        { title: "Size", text: analysis.sections.size },
        {
          title: "Demographics",
          text: analysis.sections.demographics,
          missing: "No attendee roles or cities were recorded for this event.",
        },
        {
          title: "Revenue",
          text: analysis.sections.revenue,
          missing: "This was a free event, so there is no ticket revenue.",
        },
      ]
    : [];

  return (
    <section className="mt-8 border-t border-border pt-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm leading-tight font-black text-foreground">
          AI analysis
        </h2>
        {phase !== "checking" && (
          <Button
            type="button"
            variant={analysis ? "outline" : "default"}
            size="sm"
            className="h-8 shrink-0 px-3 text-xs"
            disabled={analyzing}
            onClick={analyze}
          >
            {analyzing
              ? "Analyzing…"
              : analysis
                ? "Analyze again"
                : "Analyze event"}
          </Button>
        )}
      </div>

      {phase === "checking" && (
        <div className="mt-4">
          <Lines />
        </div>
      )}

      <div role="status" aria-live="polite">
        {analyzing && (
          <Card className="mt-4 gap-3 p-4">
            <p className="text-xs text-muted-foreground">
              Analyzing this event. This can take up to a minute.
            </p>
            <Lines />
          </Card>
        )}
      </div>

      {error && !analyzing && (
        <Card className="mt-4 flex flex-col items-start gap-3 p-4" role="alert">
          <p className="text-sm font-bold text-foreground">
            The analysis didn&apos;t finish.
          </p>
          <p className="text-xs text-muted-foreground">{error}</p>
          <Button
            type="button"
            size="sm"
            className="h-8 px-3 text-xs"
            onClick={analyze}
          >
            Try again
          </Button>
        </Card>
      )}

      {phase === "idle" && !analysis && !error && (
        <p className="mt-3 text-xs text-muted-foreground">
          Get a plain-language read on this event&apos;s size, who attended and
          ticket revenue. Only grouped counts are sent to the AI service, never
          attendee names or emails.
        </p>
      )}

      {analysis && !analyzing && (
        <Card className="mt-4 p-4">
          <dl className="space-y-4">
            {sections.map((section) => (
              <div key={section.title}>
                <dt className="text-xs text-muted-foreground">
                  {section.title}
                </dt>
                <dd
                  className={
                    section.text
                      ? "mt-1 text-sm text-foreground"
                      : "mt-1 text-xs text-muted-foreground"
                  }
                >
                  {section.text ?? section.missing}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">
            Analyzed {formatGeneratedAt(analysis.generatedAt)}, from grouped
            counts as they stood then.
          </p>
        </Card>
      )}
    </section>
  );
}
