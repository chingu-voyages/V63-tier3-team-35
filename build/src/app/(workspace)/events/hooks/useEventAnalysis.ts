import { useState } from "react";
import type { AnalysisState } from "../types";


export const useEventAnalysis = () => {
  const [state, setState] = useState<AnalysisState>("idle");
  const [savedAt, setSavedAt] = useState("");

  // Mock: replace with the real AI request later
  function analyze() {
    setState("loading");
    setTimeout(() => {
      setSavedAt(
        new Date().toLocaleString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      setState("done");
    }, 2000);
  }

  return { state, savedAt, analyze };
}