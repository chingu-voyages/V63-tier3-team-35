"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import { authClient } from "@/lib/auth/client";
import { useWorkspace } from "./WorkspaceProvider";

const item =
  "flex cursor-default items-center rounded-md px-2 py-1.5 text-sm text-foreground outline-none select-none data-[highlighted]:bg-muted data-[disabled]:opacity-60";

/**
 * Up to two letters for the round button: the first and last word of a name
 * ("Ngozi Adeyemi" -> "NA"), or the first two letters of a single word, which
 * also covers an account with only an email ("ada@example.com" -> "AD").
 */
export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters =
    words.length === 1
      ? [...words[0]].slice(0, 2)
      : [[...words[0]][0], [...words[words.length - 1]][0]];
  return letters.join("").toUpperCase();
}

/**
 * The round button at the end of the header. An account gets "Sign out"; a
 * guest has no account to sign out of, so they get the ways into one.
 */
export function AccountMenu() {
  const { isGuest, name, accountName } = useWorkspace();
  // A guest has no name of their own yet, so theirs come from the workspace
  const initials = initialsOf(accountName ?? name);
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setSigningOut(true);
    setFailed(false);
    const { error } = await authClient.signOut().catch(() => ({
      error: true,
    }));
    if (error) {
      setSigningOut(false);
      setFailed(true);
      return;
    }
    // A full page load, not router.push: it drops every workspace page the
    // browser has cached, so nothing of the account is left behind it
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Account menu"
        className="flex size-9 items-center justify-center rounded-full border border-border bg-secondary text-[13px] font-medium text-secondary-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {initials}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="isolate z-50">
          <Menu.Popup className="min-w-40 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none">
            {isGuest ? (
              <>
                <Menu.Item className={item} onClick={() => router.push("/signup")}>
                  Sign up
                </Menu.Item>
                <Menu.Item className={item} onClick={() => router.push("/login")}>
                  Log in
                </Menu.Item>
              </>
            ) : (
              <>
                {/* Stays open while it works, so a failure can be shown here */}
                <Menu.Item
                  className={item}
                  closeOnClick={false}
                  disabled={signingOut}
                  onClick={signOut}
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </Menu.Item>
                {failed && (
                  <p role="alert" className="px-2 py-1.5 text-xs text-destructive">
                    We couldn&apos;t sign you out. Try again.
                  </p>
                )}
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
