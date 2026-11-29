import { Header } from "@/components/layout/Header";


export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header /> 
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {children}
      </main>
    </>
  );
}
