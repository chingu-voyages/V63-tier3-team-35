import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useEventAnalysis } from "../hooks/useEventAnalysis";
import { AnalyzeButton } from "./analysis/AnalyzeButton";
import { AnalysisPanel } from "./analysis/AnalysisPanel";
import { LoadingPanel } from "./analysis/LoadingPanel";
import { ErrorPanel } from "./analysis/ErrorPanel";
import { IdlePanel } from "./analysis/IdlePanel";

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

export const PastEventItem = ({
  event,
  organizationId,
}: {
  event: EventRow;
  organizationId: string | null;
}) => {
  // The list also carries other workspaces' public events; the analysis API
  // refuses those, so they get no button at all
  const owned = Boolean(organizationId) && event.organizationId === organizationId;
  const { state, analysis, error, analyze } = useEventAnalysis(
    event.id,
    owned ? organizationId : null,
  );
  // An analysis saved on an earlier visit starts folded away so the list
  // stays scannable; one you just asked for opens by itself
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const loading = state === "loading";
  const showSaved = Boolean(analysis) && open && !loading;

  return (
    <li className="overflow-hidden rounded-md border border-border">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-4 py-4">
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

        {owned && (
          <div className="flex shrink-0 items-center gap-2">
            {analysis && !loading && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1 px-2 text-xs"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpen((current) => !current)}
              >
                {open ? "Hide analysis" : "View analysis"}
                <ChevronDown
                  className={`size-3 transition-transform ${open ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </Button>
            )}
            <AnalyzeButton
              state={state}
              onClick={() => {
                setOpen(true);
                analyze();
              }}
            />
          </div>
        )}
      </div>

      {owned && state !== "checking" && (
        <div id={panelId} className="border-t border-border empty:hidden">
          {state === "idle" && <IdlePanel />}
          {loading && <LoadingPanel />}
          {state === "error" && error && <ErrorPanel message={error} />}
          {state === "error" && analysis && open && (
            <p className="px-4 text-xs text-muted-foreground">
              Showing the last saved analysis.
            </p>
          )}
          {showSaved && analysis && <AnalysisPanel data={analysis} />}
        </div>
      )}
    </li>
  );
};
