import Image from "next/image";
import { RotateCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AnalysisState } from "../../types";

const ButtonContent = ({ state }: { state: AnalysisState }) => {
  switch (state) {
    case "loading":
      return (
        <>
          <Sparkles className="size-3" /> Analyzing…
        </>
      );
    case "error":
      return (
        <>
          <RotateCw className="size-3" /> Try again
        </>
      );
    case "done":
      return (
        <>
          <RotateCw className="size-3" /> Re-analyze
        </>
      );
    case "checking":
    default:
      return (
        <>
          <Image src="/ai.png" alt="" width={14} height={14} aria-hidden />{" "}
          Analyze event
        </>
      );
  }
};

export const AnalyzeButton = ({
  state,
  onClick,
}: {
  state: AnalysisState;
  onClick: () => void;
}) => {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8 shrink-0 gap-1.5 px-3 text-xs"
      disabled={state === "loading" || state === "checking"}
      aria-busy={state === "loading"}
      onClick={onClick}
    >
      <ButtonContent state={state} />
    </Button>
  );
};
