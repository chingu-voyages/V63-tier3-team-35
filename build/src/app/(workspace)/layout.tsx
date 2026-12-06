"use client";
import { AppHeader } from "@/components/workspace/AppHeader";
import { Suspense } from "react";
import { Footer } from "@/components/layout/Footer";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The (main) layout already provides <main>, as a flex row: stack here
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback="Loading...">
        <AppHeader accountInitials="KA" />
        <main className="flex w-full flex-1 flex-col">{children}</main>
        <Footer />
      </Suspense>
    </div>
  );
}
