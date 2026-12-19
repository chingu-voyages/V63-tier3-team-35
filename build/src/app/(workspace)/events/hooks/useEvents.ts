import { useEffect, useState } from "react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import type { EventRow } from "../types";

/** A guest who chose "Start with empty workspace" on the home page */
function choseEmptyWorkspace() {
  try {
    const guest = JSON.parse(localStorage.getItem("guestOrganizer") ?? "{}");
    return guest.dataset === "empty";
  } catch {
    return false;
  }
}

/**
 * The events to list: the current workspace's own, plus every public event
 * as sample data unless a guest asked for an empty workspace.
 *
 * Which workspace that is comes from the session on the server. Nothing here
 * chooses it, so there is no id to pass and no way to ask for someone else's.
 */
export function useEvents() {
  const { id: organizationId, isGuest } = useWorkspace();
  const [events, setEvents] = useState<EventRow[]>([]);
  // True until the first answer (or failure) comes back, so the page can
  // tell "still fetching" from "no events"
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const includePublic = !(isGuest && choseEmptyWorkspace());

    fetch(`/api/events?isPub=${includePublic}`)
      .then((res) => res.json())
      .then((data) => {
        if (!Array.isArray(data?.events))
          throw new Error("Invalid response data");
        if (!cancelled) setEvents(data.events);
      })
      .catch((error) => console.error("Error fetching events:", error))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isGuest]);

  // The workspace id tells "ours" from "public" in the past events list
  return { events, organizationId, loading };
}
