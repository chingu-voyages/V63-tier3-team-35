import {
  type ChannelResult,
  SOURCE_LABELS,
} from "../hooks/usePromotionalSource";

const pct = (numerator: number, denominator: number) => {
  if (!denominator) return "—";
  return `${Math.round((numerator / denominator) * 100)}%`;
};

export const MetricCards = ({ data }: { data: ChannelResult[] }) => {
  const totalRegistered = data.reduce((s, r) => s + r.registered, 0);
  const totalAttended = data.reduce((s, r) => s + r.attended, 0);

  const topChannel = data.reduce<ChannelResult | null>((best, r) => {
    const score = r.registered + r.attended;
    const bestScore = best ? best.registered + best.attended : -1;
    return score > bestScore ? r : best;
  }, null);

  const unknownRow = data.find((r) => r.channel === "UNKNOWN");
  const unknownReg = unknownRow?.registered ?? 0;
  const unknownAttended = unknownRow?.attended ?? 0;
  const unknownTotal = unknownReg + unknownAttended;
  const unknownPct = pct(unknownTotal, totalRegistered + totalAttended);

  const cards = [
    {
      label: "Registrations",
      value: String(totalRegistered),
      sub: null,
    },
    {
      label: "Check-ins",
      value: String(totalAttended),
      sub: pct(totalAttended, totalRegistered),
    },
    {
      label: "Top source",
      value: topChannel
        ? (SOURCE_LABELS[topChannel.channel] ?? topChannel.channel)
        : "—",
      sub: null,
    },
    {
      label: "Unknown",
      value: unknownPct,
      sub: null,
    },
  ];

  return (
    <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map(({ label, value, sub }) => (
        <div
          key={label}
          className="rounded-lg border border-border bg-muted/40 px-4 py-3"
        >
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black tracking-tight text-foreground">
              {value}
            </span>
            {sub && (
              <span className="text-xs font-medium text-muted-foreground">
                {sub}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
};
