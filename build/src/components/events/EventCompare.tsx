"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { PROMO_SOURCE_LABELS } from "@/app/(workspace)/events/[id]/attendees/actions";
import {
  EXPECTED_ROLE_FIELDS,
  eventTypeLabel,
  formatEventDate,
  formatTicketPrice,
} from "@/lib/event-format";

type ExpectedRoleKey = (typeof EXPECTED_ROLE_FIELDS)[number]["key"];

export type ComparableEvent = {
  id: string;
  name: string;
  eventType: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  expectedAttendance?: number;
  targetAttendance: number;
  ticketPrice: number | null;
  currency: string | null;
  _count: { attendees: number };
} & Partial<Record<ExpectedRoleKey, number | null>>;

type Tally = { registered: number; checkedIn: number };
type EventStats = Tally & {
  byRole: Record<string, Tally>;
  bySource: Record<string, Tally>;
};

type Row = {
  label: string;
  /** `stats` is undefined for events this workspace does not own */
  cell: (event: ComparableEvent, stats: EventStats | undefined) => React.ReactNode;
};
type FieldOption = { id: string; label: string; rows: Row[] };

const NONE = <span className="text-muted-foreground">—</span>;

function percent(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : null;
}

/** "12 registered · 9 attended", with the expectation underneath when set */
function TallyCell({ tally, expected }: { tally?: Tally; expected?: number | null }) {
  const { registered, checkedIn } = tally ?? { registered: 0, checkedIn: 0 };
  return (
    <>
      <span className="font-bold text-foreground">{registered}</span> registered
      {" · "}
      <span className="font-bold text-foreground">{checkedIn}</span> attended
      {expected != null && (
        <span className="block text-muted-foreground">Expected {expected}</span>
      )}
    </>
  );
}

const FIELD_GROUPS: { title: string; fields: FieldOption[] }[] = [
  {
    title: "Details",
    fields: [
      {
        id: "date",
        label: "Date and time",
        rows: [
          {
            label: "Date and time",
            cell: (event) => (
              <>
                {formatEventDate(event.date)}
                <span className="block text-muted-foreground">
                  {event.startTime}–{event.endTime}
                </span>
              </>
            ),
          },
        ],
      },
      {
        id: "type",
        label: "Type",
        rows: [{ label: "Type", cell: (event) => eventTypeLabel(event.eventType) }],
      },
      {
        id: "location",
        label: "Location",
        rows: [{ label: "Location", cell: (event) => event.location }],
      },
      {
        id: "ticketPrice",
        label: "Ticket price",
        rows: [
          {
            label: "Ticket price",
            cell: (event) => formatTicketPrice(event.ticketPrice, event.currency),
          },
        ],
      },
    ],
  },
  {
    title: "Attendance",
    fields: [
      {
        id: "expectedAttendance",
        label: "Expected attendance",
        rows: [
          {
            label: "Expected attendance",
            cell: (event) => event.expectedAttendance ?? NONE,
          },
        ],
      },
      {
        id: "targetAttendance",
        label: "Target attendance",
        rows: [
          {
            label: "Target attendance",
            cell: (event) => event.targetAttendance || NONE,
          },
        ],
      },
      {
        id: "registered",
        label: "Registrations",
        rows: [
          {
            label: "Registrations",
            cell: (event, stats) => stats?.registered ?? event._count.attendees,
          },
        ],
      },
      {
        id: "checkedIn",
        label: "Attended",
        rows: [
          { label: "Attended", cell: (_event, stats) => stats?.checkedIn ?? NONE },
        ],
      },
      {
        id: "attendanceRate",
        label: "Attendance rate",
        rows: [
          {
            label: "Attendance rate",
            cell: (_event, stats) =>
              (stats && percent(stats.checkedIn, stats.registered)) ?? NONE,
          },
        ],
      },
      {
        id: "vsTarget",
        label: "Attended vs target",
        rows: [
          {
            label: "Attended vs target",
            cell: (event, stats) =>
              (stats && percent(stats.checkedIn, event.targetAttendance)) ?? NONE,
          },
        ],
      },
    ],
  },
  {
    title: "Breakdowns",
    fields: [
      {
        id: "roles",
        label: "Audience by role",
        rows: [
          ...EXPECTED_ROLE_FIELDS.map(({ key, role, label }) => ({
            label,
            cell: (event: ComparableEvent, stats: EventStats | undefined) =>
              stats ? (
                <TallyCell tally={stats.byRole[role]} expected={event[key]} />
              ) : event[key] != null ? (
                <span className="text-muted-foreground">Expected {event[key]}</span>
              ) : (
                NONE
              ),
          })),
          {
            label: "Role not recorded",
            cell: (_event, stats) =>
              stats ? <TallyCell tally={stats.byRole.UNKNOWN} /> : NONE,
          },
        ],
      },
      {
        id: "sources",
        label: "Promo source",
        rows: [
          ...Object.entries(PROMO_SOURCE_LABELS).map(([code, label]) => ({
            label,
            cell: (_event: ComparableEvent, stats: EventStats | undefined) =>
              stats ? <TallyCell tally={stats.bySource[code]} /> : NONE,
          })),
          {
            label: "Unknown",
            cell: (_event, stats) =>
              stats ? <TallyCell tally={stats.bySource.UNKNOWN} /> : NONE,
          },
        ],
      },
    ],
  },
];

const DEFAULT_FIELDS = [
  "date",
  "registered",
  "checkedIn",
  "attendanceRate",
  "vsTarget",
  "roles",
];
const DEFAULT_EVENT_COUNT = 3;

const checkbox = "size-4 shrink-0 accent-primary";
const legend = "text-xs font-bold text-foreground";

function toggle(set: Set<string>, id: string) {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}

type Props = {
  /** Past events, most recent first */
  events: ComparableEvent[];
  /** The workspace whose attendance figures may be shown */
  organizationId: string | null;
};

export function EventCompare({ events, organizationId }: Props) {
  // null while the figures are still loading
  const [loaded, setLoaded] = useState<Record<string, EventStats> | null>(null);
  const stats = loaded ?? {};
  const [typeFilter, setTypeFilter] = useState("ALL");
  // null until the user ticks something: the most recent events by default
  const [pickedEvents, setPickedEvents] = useState<Set<string> | null>(null);
  const [fields, setFields] = useState(() => new Set(DEFAULT_FIELDS));

  useEffect(() => {
    if (!organizationId) return;
    let cancelled = false;
    fetch(`/api/events/stats?orgId=${encodeURIComponent(organizationId)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled) setLoaded(data?.stats ?? {});
      })
      .catch((error) => console.error("Error fetching event stats:", error));
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const types = [...new Set(events.map((event) => event.eventType))];
  const listed =
    typeFilter === "ALL"
      ? events
      : events.filter((event) => event.eventType === typeFilter);
  const selectedIds =
    pickedEvents ??
    new Set(listed.slice(0, DEFAULT_EVENT_COUNT).map((event) => event.id));
  const compared = listed.filter((event) => selectedIds.has(event.id));
  const groups = FIELD_GROUPS.map((group) => ({
    title: group.title,
    rows: group.fields
      .filter((field) => fields.has(field.id))
      .flatMap((field) => field.rows),
  })).filter((group) => group.rows.length > 0);
  const missingStats =
    (loaded !== null || !organizationId) &&
    compared.some((event) => !stats[event.id]);

  return (
    <div className="mt-4 space-y-4">
      <Card className="gap-5 px-4 py-4">
        <fieldset>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className={`${legend} float-left`}>Events to compare</legend>
            {types.length > 1 && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Type
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                  className="h-7 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="ALL">All types</option>
                  {types.map((type) => (
                    <option key={type} value={type}>
                      {eventTypeLabel(type)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <ul className="clear-both mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {listed.map((event) => (
              <li key={event.id}>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    className={`${checkbox} mt-0.5`}
                    checked={selectedIds.has(event.id)}
                    onChange={() => setPickedEvents(toggle(selectedIds, event.id))}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs leading-tight font-medium text-foreground">
                      {event.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatEventDate(event.date)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <fieldset className="border-t border-border pt-4">
          <legend className={`${legend} float-left`}>Fields to show</legend>
          <div className="clear-both grid gap-4 pt-2 sm:grid-cols-3">
            {FIELD_GROUPS.map((group) => (
              <div key={group.title}>
                <p className="text-xs text-muted-foreground">{group.title}</p>
                <ul className="mt-1.5 space-y-1.5">
                  {group.fields.map((field) => (
                    <li key={field.id}>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                        <input
                          type="checkbox"
                          className={checkbox}
                          checked={fields.has(field.id)}
                          onChange={() => setFields(toggle(fields, field.id))}
                        />
                        {field.label}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </fieldset>
      </Card>

      {compared.length === 0 || groups.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
          {compared.length === 0
            ? "Tick at least one event to compare."
            : "Tick at least one field to show."}
        </p>
      ) : (
        <Card className="gap-0 py-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">
                Comparison of {compared.length} past events
              </caption>
              <thead>
                <tr className="border-b border-border">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 w-36 min-w-36 bg-card px-4 py-3 font-normal text-muted-foreground"
                  >
                    Field
                  </th>
                  {compared.map((event) => (
                    <th
                      key={event.id}
                      scope="col"
                      className="min-w-44 px-4 py-3 align-top font-bold"
                    >
                      <Link
                        href={`/events/${event.id}`}
                        className="text-foreground underline-offset-4 outline-none hover:underline focus-visible:underline"
                      >
                        {event.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Fragment key={group.title}>
                    <tr className="border-b border-border bg-muted">
                      <th
                        scope="colgroup"
                        colSpan={compared.length + 1}
                        className="px-4 py-1.5 text-[0.6875rem] font-bold text-muted-foreground"
                      >
                        <span className="sticky left-4">{group.title}</span>
                      </th>
                    </tr>
                    {group.rows.map((row) => (
                      <tr
                        key={`${group.title}-${row.label}`}
                        className="border-b border-border last:border-b-0"
                      >
                        <th
                          scope="row"
                          className="sticky left-0 z-10 bg-card px-4 py-2.5 align-top font-medium text-foreground"
                        >
                          {row.label}
                        </th>
                        {compared.map((event) => (
                          <td
                            key={event.id}
                            className="px-4 py-2.5 align-top text-foreground tabular-nums"
                          >
                            {row.cell(event, stats[event.id])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {compared.length > 0 && missingStats && (
        <p className="text-xs text-muted-foreground">
          Attendance figures are shown only for events in your own workspace.
        </p>
      )}
    </div>
  );
}
