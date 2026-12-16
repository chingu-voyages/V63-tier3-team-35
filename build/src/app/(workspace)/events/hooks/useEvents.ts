import { useEffect, useState } from "react";
import { currentDeviceUniqueId } from "@/lib/auth/ui";
import type { EventRow } from "../types";

export function useEvents(accessMode: string | null) {
  const [dataSetType, setDataSetType] = useState<"sample" | "empty" | null>(
    null,
  );
  const [events, setEvents] = useState<EventRow[]>([]);
  // The workspace id: attendance figures in Compare are limited to its events
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  async function fetchEvents(associationId: string | null) {
    try {
      const url = associationId
        ? `/api/events?orgId=${associationId}&isPub=true`
        : `/api/events`;
      const res = await fetch(url);
      const data = await res.json();
      if (data && Array.isArray(data.events)) {
        setEvents(data.events);
      } else {
        throw new Error("Invalid response data");
      }
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  }

  useEffect(() => {
    // if mode is guest, check kind of dataset selected; sample | empty
    //     --> empty set shows a ui that its empty set, and a button to create a new event
    //     --> sample set seeks the currentUserDeviceId[using fingerprintJS]; use that id to check if any sets were created by user in DB
    //          --> still on sample set, if no sets were created by user, show the buttons; create new event & load sample data [fetching all event data marked as public]
    //

    async function checkUserDeviceId() {
      return await currentDeviceUniqueId();
    }

    if (accessMode === "guest") {
      const guestAccessData = localStorage.getItem("guestOrganizer");
      if (guestAccessData) {
        const { dataset } = JSON.parse(guestAccessData);
        if (dataset === "empty") {
          setDataSetType("empty");
        } else if (dataset === "sample") {
          setDataSetType("sample");

          checkUserDeviceId().then((deviceId) => {
            if (deviceId && deviceId !== "unknown-device-id") {
              // fetch all events created by this deviceId
              setOrganizationId(deviceId);
              fetchEvents(deviceId);
            }
          });
        }
      }
    } else {
      // No ?mode=guest doesn't mean there's no workspace: this browser's
      // device id may already own events from an earlier visit, so look
      // those up first and only fall back to the org-less (public) fetch
      // when there's genuinely no device id to key off.
      checkUserDeviceId().then((deviceId) => {
        if (deviceId && deviceId !== "unknown-device-id") {
          setOrganizationId(deviceId);
          fetchEvents(deviceId);
        } else {
          fetchEvents(null);
        }
      });
    }
  }, [accessMode]);

  return { events, dataSetType, organizationId };
}