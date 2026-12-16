import Link from "next/link";

import { useEventAnalysis } from "../hooks/useEventAnalysis";
import { AnalyzeButton } from "./analysis/AnalyzeButton";
import { AnalysisPanel } from "./analysis/AnalysisPanel";
import { LoadingPanel } from "./analysis/LoadingPanel";
import { ErrorPanel } from "./analysis/ErrorPanel";
import { IdlePanel } from "./analysis/IdlePanel";
import { MOCK_ANALYSIS } from "./analysis/mock-analysis";

import type { EventRow } from "../types";

const shortDate = (date: string) => {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
};

export const PastEventItem = ({ event }: { event: EventRow }) => {
  const { state, savedAt, analyze } = useEventAnalysis();

  return (
    <li className="overflow-hidden rounded-md border border-border">
      <div className="flex items-start justify-between gap-4 px-4 py-4">
        <div className="min-w-0">
          <Link
            href={`/events/${event.id}`}
            className="text-sm font-bold text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {event.name}
          </Link>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Completed · {shortDate(event.date)}
          </p>
        </div>

        <AnalyzeButton state={state} onClick={analyze} />
      </div>

      <div className="border-t border-border">
        {state === "idle" && <IdlePanel />}
        {state === "loading" && <LoadingPanel />}
        {state === "error" && <ErrorPanel />}
        {state === "done" && (
          <AnalysisPanel data={MOCK_ANALYSIS} savedAt={savedAt} />
        )}
      </div>
    </li>
  );
};
