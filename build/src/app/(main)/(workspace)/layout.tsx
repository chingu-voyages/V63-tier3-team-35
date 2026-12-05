"use client";
import { AppHeader } from "@/components/workspace/AppHeader";
import { Suspense } from "react";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The (main) layout already provides <main>, as a flex row: stack here
  return (
    <Suspense fallback="Loading...">
      <div className="flex w-full flex-1 flex-col">
        <AppHeader accountInitials="KA" />
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </Suspense>
  );
}
