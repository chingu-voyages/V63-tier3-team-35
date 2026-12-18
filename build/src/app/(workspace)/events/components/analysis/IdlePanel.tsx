import { Sparkles } from "lucide-react";

export const IdlePanel = () => {
  return (
    <div className="flex items-start gap-2.5 px-4 py-3">
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
      <p className="text-xs text-muted-foreground">
        Get an <span className="text-primary">AI summary</span> of how this
        event performed:{" "}
        <span className="text-primary">size, demographics and revenue</span>.
        Only grouped counts are sent to the{" "}
        <span className="text-primary">AI service</span>, never attendee names
        or emails.
      </p>
    </div>
  );
};
