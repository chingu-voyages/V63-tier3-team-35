import { HardDrive, Info } from "lucide-react";
import type { MockAnalysis } from "../../types";
import { StatCard } from "../StatCard";

const SizeSection = ({ size }: { size: MockAnalysis["size"] }) => {
  return (
    <div>
      <p className="text-xs font-bold text-foreground">Size</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <StatCard label="Registrations" value={size.registrations} />
        <StatCard
          label="Check-ins"
          value={size.checkIns}
          sub={size.checkInRate}
        />
        <StatCard label="No-shows" value={size.noShows} sub={size.noShowRate} />
      </div>
    </div>
  );
};

const DemographicsSection = ({
  demographics,
}: {
  demographics: MockAnalysis["demographics"];
}) => {
  return (
    <div>
      <p className="text-xs font-bold text-foreground">Demographics</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <StatCard label="Age" value={demographics.age} />
        <StatCard label="Gender" value={demographics.gender} />
        <StatCard label="Location" value={demographics.location} />
      </div>
    </div>
  );
};

const RevenueSection = ({ revenue }: { revenue: MockAnalysis["revenue"] }) => {
  return (
    <div>
      <p className="text-xs font-bold text-foreground">Revenue</p>
      {revenue.type === "paid" ? (
        <div className="mt-2 grid grid-cols-3 gap-2">
          <StatCard
            label="Gross revenue"
            value={revenue.gross}
            sub={revenue.tickets}
          />
          <StatCard label="Avg. ticket" value={revenue.avgTicket} />
          <StatCard
            label="Refunds"
            value={revenue.refunds}
            sub={revenue.refundOrders}
          />
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Info className="size-3.5 shrink-0" />
          No revenue data for this event. This is a free event or ticket prices
          weren&apos;t set.
        </div>
      )}
    </div>
  );
};

export const AnalysisPanel = ({
  data,
  savedAt,
}: {
  data: MockAnalysis;
  savedAt: string;
}) => {
  return (
    <div className="space-y-5 px-4 pb-5 pt-4">
      <p className="text-sm text-foreground">{data.summary}</p>
      <SizeSection size={data.size} />
      <DemographicsSection demographics={data.demographics} />
      <RevenueSection revenue={data.revenue} />
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <HardDrive className="size-3.5 shrink-0" />
        Saved with this event · {savedAt}
      </div>
    </div>
  );
};
