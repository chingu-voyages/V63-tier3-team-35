import { AlertCircle } from "lucide-react";

export const ErrorPanel = () => {
  return (
    <div className="px-4 pb-4">
      <div className="flex items-center gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3">
        <AlertCircle className="size-4 shrink-0 text-destructive" />
        <p className="text-xs text-destructive">
          Couldn&apos;t analyze this event. Your data wasn&apos;t changed. Try
          again in a few minutes.
        </p>
      </div>
    </div>
  );
};
