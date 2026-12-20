import {
  BarChart,
  Bar,
  Rectangle,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  type ChannelResult,
  SOURCE_LABELS,
} from "../hooks/usePromotionalSource";

export const SourceChart = ({ data }: { data: ChannelResult[] }) => {
  if (!data.length) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        No registrations recorded yet. Add attendees to events to see channel
        breakdowns here
      </p>
    );
  }

  const chartData = data.map((r) => ({
    channel: r.channel,
    label: SOURCE_LABELS[r.channel] ?? r.channel,
    registered: r.registered,
    attended: r.attended,
  }));

  return (
    <div className="mt-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rounded-sm bg-primary/25"
            aria-hidden="true"
          />
          Registered
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rounded-sm bg-primary"
            aria-hidden="true"
          />
          Checked in
        </span>
      </div>

      <ResponsiveContainer width="100%" height={data.length * 40 + 40}>
        <BarChart data={chartData} layout="vertical" barGap={2}>
          <CartesianGrid horizontal={false} stroke="hsl(var(--border))" />

          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
            tickLine={false}
            axisLine={false}
          />

          <YAxis
            type="category"
            dataKey="label"
            width={96}
            tick={{ fontSize: 12, fill: "hsl(var(--foreground))" }}
            tickLine={false}
            axisLine={false}
          />

          <Tooltip
            cursor={{ fill: "hsla(22, 11%, 35%, 0.4)", opacity: 0.12 }}
            contentStyle={{
              borderRadius: "0.5rem",
              border: "1px solid hsl(var(--border))",
              background: "hsl(var(--popover))",
              color: "hsl(var(--popover-foreground))",
              fontSize: 12,
            }}
            formatter={(value, name) => [
              value ?? 0,
              name === "registered" ? "Registered" : "Checked in",
            ]}
          />

          <Bar
            dataKey="registered"
            name="registered"
            radius={[0, 2, 2, 0]}
            barSize={12}
            shape={(props) => (
              <Rectangle {...props} fill="hsl(var(--vt-brand-100))" />
            )}
          />

          <Bar
            dataKey="attended"
            name="attended"
            radius={[0, 2, 2, 0]}
            barSize={12}
            shape={(props) => <Rectangle {...props} fill="var(--primary)" />}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
