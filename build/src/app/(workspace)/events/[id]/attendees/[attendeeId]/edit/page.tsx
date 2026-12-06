import EditAttendeeForm from "@/components/events/EditAttendeeForm";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Edit attendee · Eventrix" };

// The page is built from the event id in the URL, so there is nothing to
// prerender: block on the server, as events/new does
export const instant = false;

export default async function EditAttendeePage({
  params,
}: {
  params: Promise<{ id: string; attendeeId: string }>;
}) {
  const { id, attendeeId } = await params;
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <Link
        href={`/events/${id}`}
        className="text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        ← Back to event
      </Link>
      <h1 className="mt-2 text-2xl leading-tight font-black tracking-tight text-foreground">
        Edit attendee
      </h1>
      <EditAttendeeForm eventId={id} attendeeId={attendeeId} />
    </div>
  );
}
