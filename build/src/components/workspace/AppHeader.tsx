"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavItem } from "./NavItem";
import { useEffect, useState } from "react";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import { useWorkspace } from "./WorkspaceProvider";
import { useSignupPrompt } from "./SignupPrompt";

type Props = {
  accountInitials: string;
};

export function AppHeader({ accountInitials }: Props) {
  // Name and guest status come from the session, via the (workspace) layout
  const workspace = useWorkspace();
  const promptSignup = useSignupPrompt();
  const [hasSampleData, setHasSampleData] = useState(false);
  const pathname = usePathname();
  const isResults = pathname === "/results";

  useEffect(() => {
    // Only the sample-data choice is still kept in the browser
    try {
      const guest = JSON.parse(localStorage.getItem("guestOrganizer") ?? "{}");
      setHasSampleData(guest.dataset === "sample");
    } catch {
      setHasSampleData(false);
    }
  }, []);

  const navLinkClass = (isActive: boolean) =>
    cn(
      "rounded-md px-3 py-2 text-sm transition-colors",
      isActive
        ? "bg-primary font-medium text-primary-foreground"
        : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-background/80 px-4 py-3 sm:px-6">
      <Link
        href="/events"
        className="font-heading text-[17px] font-black tracking-tight text-foreground"
      >
        Eventrix
      </Link>

      <button
        type="button"
        aria-haspopup={workspace.isGuest ? "dialog" : "menu"}
        aria-label={`Switch workspace, current: ${workspace.name}`}
        // A guest has the one trial workspace: switching needs an account
        onClick={workspace.isGuest ? () => promptSignup("workspace") : undefined}
        className="flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        <span className="max-w-48 truncate">{workspace.name}</span>
      </button>

      {workspace.isGuest && hasSampleData && (
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
          Sample data
        </span>
      )}

      <nav aria-label="Main" className="flex items-center gap-1">
        <NavItem
          href="/events"
          className={navLinkClass(pathname === "/events")}
        >
          Events
        </NavItem>
        <NavItem href="/results" className={navLinkClass(isResults)}>
          Results
        </NavItem>
        {workspace.isGuest && <Badge>guest mode</Badge>}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        {workspace.isGuest && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => promptSignup("save")}
            className="flex h-9 items-center justify-center rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Save workspace
          </button>
        )}
        <button
          type="button"
          aria-label="Account menu"
          className="flex size-9 items-center justify-center rounded-full border border-border bg-secondary text-[13px] font-medium text-secondary-foreground"
        >
          {accountInitials}
        </button>
      </div>
    </header>
  );
}
