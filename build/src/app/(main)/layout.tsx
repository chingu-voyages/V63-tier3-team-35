"use client";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LogoLoader } from "@/components/layout/LogoLoader";
import { Suspense } from "react";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<LogoLoader size="lg" />}>
        <Header />
        <main className="flex w-full flex-1">{children}</main>
        <Footer />
      </Suspense>
    </div>
  );
}
