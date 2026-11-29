import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { NavItem } from "./NavItem";
import type { WorkspaceSummary } from "@/lib/types";

/** Compare needs at least this many events with attendance recorded */
const COMPARE_MIN_EVENTS = 2;

const navItemBase = "rounded-md px-3 py-2 text-sm whitespace-nowrap";
const navLink = `${navItemBase} text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-primary aria-[current=page]:font-medium aria-[current=page]:text-primary-foreground`;

type Props = {
  workspace: WorkspaceSummary;
  /** Shown in the avatar, e.g. "KA" */
  accountInitials: string;
};

export function AppHeader({ workspace, accountInitials }: Props) {
  const canCompare = workspace.eventsWithAttendance >= COMPARE_MIN_EVENTS;

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-background/80 px-4 py-3 sm:px-6">
      <Link href="/events" className="font-heading text-[17px] font-black tracking-tight text-foreground">
        Eventrix
      </Link>

      <button
        type="button"
        aria-haspopup="menu"
        aria-label={`Switch workspace, current: ${workspace.name}`}
        className="flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        <span className="max-w-48 truncate">{workspace.name}</span>
      </button>

      {workspace.hasSampleData && (
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
          Sample data
        </span>
      )}

      <nav aria-label="Main" className="flex items-center gap-1">
        <NavItem href="/events" className={navLink}>
          Events
        </NavItem>
        {canCompare ? (
          <NavItem href="/compare" className={navLink}>
            Compare
          </NavItem>
        ) : (
          <span aria-disabled="true" className={`${navItemBase} text-[hsl(var(--vt-foreground-disabled))]`}>
            Compare (needs {COMPARE_MIN_EVENTS} events)
          </span>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        {workspace.isGuest && (
          <button
            type="button"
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
