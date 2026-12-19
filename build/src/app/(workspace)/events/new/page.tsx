import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentOrganizationId } from "@/lib/workspace";
import { guestEventLimitReached } from "@/lib/guest-usage";
import { SignupPromptCard } from "@/components/workspace/SignupPrompt";
import { NewEventForm } from "./NewEventForm";

export const metadata: Metadata = { title: "New event · Eventrix" };

// Every render here depends on the visitor's session, so there is nothing to
// prerender: block on the server and keep real redirects and 404 statuses
export const instant = false;

export default async function NewEventPage() {
  const organizationId = await getCurrentOrganizationId();
  const hasEvents = organizationId
    ? Boolean(
        await prisma.event.findFirst({
          where: { organizationId },
          select: { id: true },
        }),
      )
    : false;

  // A guest who has used their allowance gets the way to an account, not a
  // form the API would refuse
  if (organizationId && (await guestEventLimitReached(organizationId)))
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
        <Link
          href="/events"
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
        >
          ← All events
        </Link>
        <SignupPromptCard reason="events" />
      </div>
    );

  const timezones = ["UTC", ...Intl.supportedValuesOf("timeZone")];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      {hasEvents && (
        <Link href="/events" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
          ← All events
        </Link>
      )}
      <h1 className="mt-2 text-2xl leading-tight font-black tracking-tight text-foreground">
        {hasEvents ? "New event" : "Create your first event"}
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Add the details now. You can record registrations and attendance
        once it is saved.
      </p>
      <NewEventForm timezones={timezones} showCancel={hasEvents} />
    </div>
  );
}
