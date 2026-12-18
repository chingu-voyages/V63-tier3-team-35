import { HardDrive, Info } from "lucide-react";
import type { GroupCount, SavedEventAnalysis } from "@/lib/event-analysis";
import { formatTicketPrice } from "@/lib/event-format";
import { StatCard } from "../StatCard";

type Metrics = SavedEventAnalysis["metrics"];

const statGrid = "mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3";

const formatSavedAt = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div>
    <h3 className="text-xs font-bold text-foreground">{title}</h3>
    {children}
  </div>
);

const Prose = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-2 text-sm text-foreground">{children}</p>
);

const NoData = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
    <Info className="size-3.5 shrink-0" aria-hidden />
    {children}
  </div>
);

const SizeSection = ({ size, text }: { size: Metrics["size"]; text: string }) => {
  const noShows = size.registrations - size.checkIns;
  const rate = size.attendanceRatePercent;
  return (
    <Section title="Size">
      <div className={statGrid}>
        <StatCard label="Registrations" value={size.registrations} />
        <StatCard
          label="Check-ins"
          value={size.checkIns}
          sub={rate === null ? undefined : `${rate}% of registered`}
        />
        <StatCard
          label="No-shows"
          value={noShows}
          sub={rate === null ? undefined : `${100 - rate}%`}
        />
      </div>
      <Prose>{text}</Prose>
    </Section>
  );
};

const Breakdown = ({ label, groups }: { label: string; groups: GroupCount[] }) => {
  if (groups.length === 0) return null;
  return (
    <div className="rounded-md bg-muted/50 px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <ul className="mt-1.5 space-y-1">
        {groups.map((group) => (
          <li
            key={group.label}
            className="flex items-baseline justify-between gap-3 text-xs"
          >
            <span className="min-w-0 truncate text-foreground">
              {group.label}
            </span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              <span className="font-bold text-foreground">
                {group.registered}
              </span>{" "}
              registered · {group.checkedIn} checked in
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const DemographicsSection = ({
  demographics,
  text,
}: {
  demographics: Metrics["demographics"];
  text: string | null;
}) => (
  <Section title="Demographics">
    {demographics ? (
      <>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Breakdown label="By role" groups={demographics.byRole} />
          <Breakdown label="By city" groups={demographics.byCity} />
        </div>
        {text && <Prose>{text}</Prose>}
      </>
    ) : (
      <NoData>No attendee roles or cities were recorded for this event.</NoData>
    )}
  </Section>
);

const RevenueSection = ({
  revenue,
  text,
}: {
  revenue: Metrics["revenue"];
  text: string | null;
}) => (
  <Section title="Revenue">
    {revenue ? (
      <>
        <div className={statGrid}>
          <StatCard
            label="Ticket revenue"
            value={formatTicketPrice(revenue.total, revenue.currency)}
            sub="Registrations × ticket price"
          />
          <StatCard label="Tickets" value={revenue.ticketsSold} />
          <StatCard
            label="Ticket price"
            value={formatTicketPrice(revenue.ticketPrice, revenue.currency)}
          />
        </div>
        {text && <Prose>{text}</Prose>}
      </>
    ) : (
      <NoData>This was a free event, so there is no ticket revenue.</NoData>
    )}
  </Section>
);

export const AnalysisPanel = ({ data }: { data: SavedEventAnalysis }) => {
  const { metrics, sections } = data;
  return (
    <div className="space-y-5 px-4 pb-5 pt-4">
      <p className="text-sm text-foreground">{sections.summary}</p>
      <SizeSection size={metrics.size} text={sections.size} />
      <DemographicsSection
        demographics={metrics.demographics}
        text={sections.demographics}
      />
      <RevenueSection revenue={metrics.revenue} text={sections.revenue} />
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <HardDrive className="size-3.5 shrink-0" aria-hidden />
        Saved with this event · {formatSavedAt(data.generatedAt)}, from the
        figures as they stood then
      </div>
    </div>
  );
};
