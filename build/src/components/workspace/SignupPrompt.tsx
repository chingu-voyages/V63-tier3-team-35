"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GUEST_ANALYSIS_LIMIT,
  GUEST_EVENT_LIMIT,
  GUEST_PROMO_LIMIT,
} from "@/lib/guest-limits";

/** What the guest was trying to do when they were asked to sign up */
export type SignupReason = "save" | "workspace" | "events" | "analysis" | "promo";

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

const KEEP =
  "Add your name, email and a password to finish signing up. This workspace and everything in it stays with your account.";

const COPY: Record<SignupReason, { title: string; description: string }> = {
  save: {
    title: "Sign up to save your workspace",
    description: `You're trying Eventrix as a guest. ${KEEP}`,
  },
  workspace: {
    title: "Sign up to manage workspaces",
    description: `Guest mode is a trial with a single workspace. ${KEEP}`,
  },
  events: {
    title: "Sign up to create more events",
    description: `A guest workspace can hold ${plural(GUEST_EVENT_LIMIT, "event")}. ${KEEP}`,
  },
  analysis: {
    title: "Sign up to analyze more events",
    description: `As a guest you can analyze ${plural(GUEST_ANALYSIS_LIMIT, "event")}. ${KEEP}`,
  },
  promo: {
    title: "Sign up to write more promotional copy",
    description: `As a guest you can generate ${plural(GUEST_PROMO_LIMIT, "draft")}, revisions included. ${KEEP}`,
  },
};

function SignupLinks() {
  return (
    <>
      <Link
        href="/login"
        className={buttonVariants({
          variant: "outline",
          className: "h-9 px-4 text-xs",
        })}
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className={buttonVariants({ className: "h-9 px-4 text-xs" })}
      >
        Sign up
      </Link>
    </>
  );
}

/** The same prompt as a block on the page, for when there is nothing else to show */
export function SignupPromptCard({ reason }: { reason: SignupReason }) {
  const { title, description } = COPY[reason];
  return (
    <Card className="mt-6 flex flex-col items-start gap-3 p-6">
      <h2 className="text-sm font-bold text-foreground">{title}</h2>
      <p className="text-xs text-muted-foreground">{description}</p>
      <div className="flex flex-wrap gap-2">
        <SignupLinks />
      </div>
    </Card>
  );
}

const SignupPromptContext = createContext<(reason: SignupReason) => void>(
  () => {},
);

/**
 * Lets anything in the workspace ask a guest to sign up or log in:
 * `useSignupPrompt()("events")` opens the dialog. This is only the asking;
 * the limits themselves are enforced by the API (lib/guest-usage.ts).
 */
export function SignupPromptProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // The reason is kept after closing so the text does not blank out while
  // the dialog animates away
  const [reason, setReason] = useState<SignupReason>("save");
  const [open, setOpen] = useState(false);
  const prompt = useCallback((next: SignupReason) => {
    setReason(next);
    setOpen(true);
  }, []);
  const { title, description } = COPY[reason];

  return (
    <SignupPromptContext value={prompt}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap gap-2">
            <SignupLinks />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SignupPromptContext>
  );
}

export function useSignupPrompt() {
  return useContext(SignupPromptContext);
}
