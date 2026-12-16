import { Sparkles } from "lucide-react";

export const IdlePanel = () => {
  return (
    <div className="flex items-start gap-2.5 px-4 py-3">
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
      <p className="text-xs text-muted-foreground">
        Get an <span className="text-primary">AI summary</span> of how this
        event performed: <span className="text-primary">size and revenue</span>.
        Event and attendee data is sent to the{" "}
        <span className="text-primary">AI service</span> for analysis.
      </p>
    </div>
  );
};
