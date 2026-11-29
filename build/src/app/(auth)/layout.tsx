import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="relative flex w-full flex-1 bg-background">
        {children}
      </main>
      <Footer />
    </div>
  );
}
