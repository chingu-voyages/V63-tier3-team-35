"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dangerText, input } from "@/components/events/EventFormFields";
import {
  ATTENDEE_ROLE_LABELS,
  setCheckIn,
  type AttendeeRecord,
} from "@/app/(workspace)/events/[id]/attendees/actions";

type Props = {
  eventId: string;
  organizationId: string;
  /** Called with the number checked in whenever the loaded list changes */
  onCheckedInCountChange?: (count: number) => void;
};

type Notice = { attendeeId: string; text: string; isError: boolean };

const rowButton = "h-8 px-3 text-xs";

function formatCheckInTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/**
 * The event's registration list: search by name or registration ID, check
 * attendees in (or undo it), and open each one for editing.
 */
export function AttendeeList({
  eventId,
  organizationId,
  onCheckedInCountChange,
}: Props) {
  const [attendees, setAttendees] = useState<AttendeeRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  // Attendees with a check-in request in flight: their button is disabled so
  // a double click cannot send a second one
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  // Undoing asks first. The attendee is kept after the prompt closes so its
  // text does not blank out while the dialog animates away.
  const [undoTarget, setUndoTarget] = useState<AttendeeRecord | null>(null);
  const [undoOpen, setUndoOpen] = useState(false);

  useEffect(() => {
    if (!organizationId) return;
    let cancelled = false;
    fetch(
      `/api/events/${eventId}/attendees?orgId=${encodeURIComponent(organizationId)}`,
    )
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled) setAttendees(data.attendees ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, organizationId]);

  const checkedInCount = attendees?.filter((a) => a.checkIn).length ?? null;
  useEffect(() => {
    if (checkedInCount !== null) onCheckedInCountChange?.(checkedInCount);
  }, [checkedInCount, onCheckedInCountChange]);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!attendees || !term) return attendees ?? [];
    return attendees.filter(
      (attendee) =>
        attendee.user?.fullName.toLowerCase().includes(term) ||
        attendee.registrationId.toLowerCase().includes(term),
    );
  }, [attendees, query]);

  /**
   * "Check in" stays available on a checked-in attendee: the request still
   * goes to the server, which refuses it and returns the original record, so
   * the organizer is told when they were checked in and nothing is recorded
   * twice. Undoing is its own button, and goes through the confirmation
   * prompt at the bottom of this component first.
   */
  async function changeCheckIn(attendee: AttendeeRecord, checkingIn: boolean) {
    if (pendingIds.has(attendee.id)) return;
    setPendingIds((ids) => new Set(ids).add(attendee.id));
    setNotice(null);

    const result = await setCheckIn(
      eventId,
      attendee.id,
      organizationId,
      checkingIn,
    );

    setPendingIds((ids) => {
      const next = new Set(ids);
      next.delete(attendee.id);
      return next;
    });
    if ("error" in result)
      return setNotice({
        attendeeId: attendee.id,
        text: result.error,
        isError: true,
      });

    setAttendees(
      (list) =>
        list?.map((item) =>
          item.id === attendee.id ? { ...item, checkIn: result.checkIn } : item,
        ) ?? null,
    );
    if (result.duplicate && result.checkIn)
      setNotice({
        attendeeId: attendee.id,
        text: `Already checked in at ${formatCheckInTime(result.checkIn.checkedInAt)}. No second check-in was recorded.`,
        isError: false,
      });
  }

  if (failed)
    return (
      <p role="alert" className={`mt-3 text-xs font-medium ${dangerText}`}>
        We couldn&apos;t load the attendee list. Reload the page to try again.
      </p>
    );
  if (!attendees)
    return (
      <p className="mt-3 text-xs text-muted-foreground">Loading attendees…</p>
    );
  if (!attendees.length)
    return (
      <p className="mt-3 text-xs text-muted-foreground">
        No one is registered yet. Add your first attendee to start the list.
      </p>
    );

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="w-full sm:max-w-xs">
          <Label htmlFor="attendee-search" className="text-xs font-bold">
            Search attendees
          </Label>
          <Input
            id="attendee-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or registration ID, e.g. REG-4F2A9C1B"
            autoComplete="off"
            className={`${input} mt-1.5`}
          />
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {query.trim()
            ? `${matches.length} of ${attendees.length} shown · `
            : ""}
          {checkedInCount} of {attendees.length} checked in
        </p>
      </div>

      {!matches.length ? (
        <p className="mt-3 text-xs text-muted-foreground">
          No attendee matches &ldquo;{query.trim()}&rdquo;. Check the spelling
          or search by registration ID.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-md border border-border">
          {matches.map((attendee) => {
            const name = attendee.user?.fullName ?? "Unknown attendee";
            const role =
              ATTENDEE_ROLE_LABELS[
                attendee.attendeeRole as keyof typeof ATTENDEE_ROLE_LABELS
              ];
            const details = [attendee.user?.email, attendee.user?.city, role]
              .filter(Boolean)
              .join(" · ");
            const checkIn = attendee.checkIn ?? null;
            const pending = pendingIds.has(attendee.id);
            return (
              <li key={attendee.id} className="px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <span className="truncate">{name}</span>
                      {checkIn && (
                        <Badge variant="secondary">
                          Checked in {formatCheckInTime(checkIn.checkedInAt)}
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="font-mono">
                        {attendee.registrationId}
                      </span>
                      {details && ` · ${details}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {checkIn && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className={rowButton}
                        disabled={pending}
                        aria-label={`Undo check-in for ${name}`}
                        onClick={() => {
                          setUndoTarget(attendee);
                          setUndoOpen(true);
                        }}
                      >
                        Undo check-in
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={checkIn ? "outline" : "default"}
                      className={rowButton}
                      disabled={pending}
                      aria-label={`Check in ${name}`}
                      onClick={() => changeCheckIn(attendee, true)}
                    >
                      {pending ? "Saving…" : "Check in"}
                    </Button>
                    <Link
                      href={`/events/${eventId}/attendees/${attendee.id}/edit`}
                      aria-label={`Edit ${name}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                        className: rowButton,
                      })}
                    >
                      Edit
                    </Link>
                  </div>
                </div>
                {notice?.attendeeId === attendee.id && (
                  <p
                    role={notice.isError ? "alert" : "status"}
                    className={`mt-1.5 text-xs font-medium ${notice.isError ? dangerText : "text-muted-foreground"}`}
                  >
                    {notice.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={undoOpen} onOpenChange={setUndoOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>
              Undo check-in for {undoTarget?.user?.fullName ?? "this attendee"}?
            </DialogTitle>
            <DialogDescription>
              {undoTarget?.checkIn
                ? `They were checked in at ${formatCheckInTime(undoTarget.checkIn.checkedInAt)}. `
                : ""}
              Undoing removes that record and lowers the checked-in count by
              one. You can check them in again at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-4 text-xs"
              onClick={() => setUndoOpen(false)}
            >
              Keep checked in
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-9 px-4 text-xs"
              onClick={() => {
                setUndoOpen(false);
                if (undoTarget) changeCheckIn(undoTarget, false);
              }}
            >
              Undo check-in
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
