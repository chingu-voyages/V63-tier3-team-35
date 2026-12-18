export const LoadingPanel = () => {
  return (
    <div className="px-4 py-4" role="status">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <div>
          <p className="text-sm font-medium text-foreground">
            Analyzing your event…
          </p>
          <p className="text-xs text-muted-foreground">
            This can take up to a minute.
          </p>
        </div>
      </div>
      <div className="mt-4 space-y-2" aria-hidden>
        {[92, 78, 55].map((w, i) => (
          <div
            key={i}
            className="h-3 animate-pulse rounded-full bg-muted"
            style={{ width: `${w}%` }}
          />
        ))}
      </div>
    </div>
  );
};
