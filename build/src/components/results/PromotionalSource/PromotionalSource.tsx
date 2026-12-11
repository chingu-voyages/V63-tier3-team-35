"use client";

import { MetricCards } from "./MetricCards";
import { SourceChart } from "./SourceChart";
import { usePromotionalSource } from "../hooks/usePromotionalSource";

export const PromotionalSource = () => {
  const { data, error } = usePromotionalSource();

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="text-sm font-black text-foreground">
        Turnout by promotional source
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Attendees with no recorded source appear under &ldquo;Unknown&rdquo;
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 text-xs text-muted-foreground text-red-500"
        >
          Couldn&apos;t reach the server — showing sample data
        </p>
      )}

      <MetricCards data={data} />
      <SourceChart data={data} />
    </div>
  );
};
