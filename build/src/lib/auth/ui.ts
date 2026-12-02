"use client";

import FingerprintJS from "@fingerprintjs/fingerprintjs";
export async function currentDeviceUniqueId() {
  const fpPromise = FingerprintJS.load();

  // Get the visitor identifier when you need it.
  const fp = await fpPromise;
  const result = await fp.get();
  console.log("currentDeviceUniqueId: ", result.visitorId);
  return result.visitorId ?? "unknown-device-id";
}
