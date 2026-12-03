"use client";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Suspense } from "react";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback="Loading...">
        <Header />
        <main className="flex w-full flex-1">{children}</main>
        <Footer />
      </Suspense>
    </div>
  );
}
