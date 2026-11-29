import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="relative flex min-h-screen w-full bg-background">
      <Link
        className="absolute top-6 left-5 inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none sm:top-8 sm:left-8"
        href="/"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to home
      </Link>
      {children}
    </main>
  );
}
