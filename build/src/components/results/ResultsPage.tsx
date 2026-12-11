import { PromotionalSource } from "./PromotionalSource/PromotionalSource";

export const ResultsPage = () => {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-black tracking-tight text-foreground">
        Results
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Explore insights and statistics across all your events
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*:last-child:nth-child(odd)]:lg:col-span-2">
        <PromotionalSource />
      </div>
    </section>
  );
};
