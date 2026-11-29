import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import {
  eventTypeLabel,
  formatEventDate,
  formatTicketPrice,
} from "@/lib/event-format";
import { getCurrentOrganizationId } from "@/lib/workspace";

// Every render here depends on the visitor's session, so there is nothing to
// prerender: block on the server and keep real redirects and 404 statuses
export const instant = false;

type Props = { params: Promise<{ id: string }> };

/** The workspace's own event, or anyone's public one; everything else 404s */
async function findEvent(id: string) {
  const organizationId = await getCurrentOrganizationId();
  const include = { _count: { select: { attendees: true } } };
  const owned = organizationId
    ? await prisma.event.findFirst({ where: { id, organizationId }, include })
    : null;
  return (
    owned ??
    (await prisma.event.findFirst({ where: { id, isPublic: true }, include }))
  );
}

export default async function EventDetailsPage({ params }: Props) {
  const { id } = await params;
  const event = await findEvent(id);
  if (!event) notFound();

  // Stored links are validated on create; never render any other scheme
  const registrationUrl =
    event.registrationUrl && /^https?:\/\//i.test(event.registrationUrl)
      ? event.registrationUrl
      : null;

  const facts = [
    { label: "Type", value: eventTypeLabel(event.eventType) },
    { label: "Location", value: event.location },
    {
      label: "Registered",
      value:
        event.targetAttendance > 0
          ? `${event._count.attendees} of ${event.targetAttendance} target`
          : String(event._count.attendees),
    },
    { label: "Expected attendance", value: String(event.expectedAttendance) },
    {
      label: "Tickets",
      value: formatTicketPrice(event.ticketPrice, event.currency),
    },
    { label: "Visibility", value: event.isPublic ? "Public" : "Workspace only" },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/events" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
        ← All events
      </Link>
      <h1 className="mt-2 text-2xl leading-tight font-black tracking-tight text-foreground">{event.name}</h1>
      <p className="mt-2 text-xs text-muted-foreground">
        {formatEventDate(event.date)}, {event.startTime}–{event.endTime} (
        {event.timezone.replaceAll("_", " ")})
      </p>

      <Card className="mt-6 p-4">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="text-sm font-bold text-foreground">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <p className="mt-6 text-sm whitespace-pre-line text-foreground">{event.description}</p>

      {registrationUrl && (
        <p className="mt-6">
          <a
            href={registrationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium break-all text-primary underline-offset-4 hover:underline"
          >
            {registrationUrl}
          </a>
        </p>
      )}
    </div>
  );
}
