"use client";

import { Button } from "@/components/ui/button";
import { MetricCards } from "./MetricCards";
import { SourceChart } from "./SourceChart";
import { SourceTable } from "./SourceTable";
import { usePromotionalSource } from "../hooks/usePromotionalSource";

export const PromotionalSource = () => {
  const { data, eventCount, error, retry } = usePromotionalSource();

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="text-sm font-black text-foreground">
        Turnout by promotional source
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {data
          ? `Across ${eventCount} completed event${eventCount === 1 ? "" : "s"}. `
          : ""}
        Attendees with no recorded source appear under &ldquo;Unknown&rdquo;
      </p>

      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-xs font-medium text-destructive">
            We couldn&apos;t load these figures. Check your connection and try
            again.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={retry}
          >
            Try again
          </Button>
        </div>
      )}

      {!data && !error && (
        <div
          className="mt-5 animate-pulse space-y-3"
          role="status"
          aria-label="Loading results"
        >
          <div className="h-16 rounded-lg bg-muted" />
          <div className="h-40 rounded-lg bg-muted" />
        </div>
      )}

      {data && (
        <>
          <MetricCards data={data} />
          <SourceChart data={data} />
          <SourceTable data={data} />
        </>
      )}
    </div>
  );
};
