import {
  type ChannelResult,
  SOURCE_LABELS,
} from "../hooks/usePromotionalSource";

const turnout = (row: ChannelResult) =>
  row.registered ? `${Math.round((row.attended / row.registered) * 100)}%` : "—";

/** The chart's figures as numbers: one row per source, "Unknown" included */
export const SourceTable = ({ data }: { data: ChannelResult[] }) => {
  if (!data.length) return null;
  const cell = "px-3 py-2 text-right tabular-nums";
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full text-xs">
        <caption className="sr-only">
          Registrations and check-ins by promotional source
        </caption>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Source
            </th>
            <th scope="col" className={`${cell} font-medium`}>
              Registered
            </th>
            <th scope="col" className={`${cell} font-medium`}>
              Checked in
            </th>
            <th scope="col" className={`${cell} font-medium`}>
              Turnout
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.channel} className="border-b border-border last:border-0">
              <th
                scope="row"
                className="px-3 py-2 text-left font-bold text-foreground"
              >
                {SOURCE_LABELS[row.channel] ?? row.channel}
              </th>
              <td className={cell}>{row.registered}</td>
              <td className={cell}>{row.attended}</td>
              <td className={cell}>{turnout(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
