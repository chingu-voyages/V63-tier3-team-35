"use client";

import FingerprintJS from "@fingerprintjs/fingerprintjs";
export async function currentDeviceUniqueId() {
  const fpPromise = FingerprintJS.load();

  // Get the visitor identifier when you need it.
  const fp = await fpPromise;
  const result = await fp.get();
  const visitorId =
    localStorage.getItem("currentDeviceUniqueId") ?? result.visitorId;

  if (localStorage.getItem("currentDeviceUniqueId") === null) {
    localStorage.setItem("currentDeviceUniqueId", visitorId);
  }

  console.log("currentDeviceUniqueId: ", visitorId);
  return visitorId ?? "unknown-device-id";
}
