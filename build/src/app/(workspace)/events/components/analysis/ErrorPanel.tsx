import { AlertCircle } from "lucide-react";

export const ErrorPanel = ({ message }: { message: string }) => {
  return (
    <div className="px-4 py-4" role="alert">
      <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3">
        <AlertCircle
          className="mt-0.5 size-4 shrink-0 text-destructive"
          aria-hidden
        />
        <p className="text-xs text-destructive">{message}</p>
      </div>
    </div>
  );
};
