"use client";

import Link from "next/link";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const ForgotPasswordPage = () => {
  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-16 sm:py-8 sm:px-8">
      <div className="w-full max-w-[440px]">
        <div className="mb-[30px] text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center">
            <Image
              src="/logo_orange.svg"
              alt="Eventrix"
              width={48}
              height={48}
            />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Forgot password?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Enter your email and we&apos;ll send you a reset link
          </p>
        </div>

        <div className="rounded-2xl bg-card p-6">
          <form className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                autoComplete="email"
                autoFocus
                className="h-10 rounded-md bg-background px-2.5 text-xs focus-visible:border-primary focus-visible:ring-primary/30"
                id="email"
                name="email"
                placeholder="you@example.com"
                required
                type="email"
              />
            </div>

            {/* {errorMessage ? (
            <p
              aria-live="polite"
              className="rounded-lg bg-[hsl(var(--vt-danger-surface))] px-3 py-2 text-sm text-[hsl(var(--vt-danger-text))]"
              role="alert"
            >
              {errorMessage}
            </p>
          ) : null} */}

            {/* {isSubmitted ? (
            <p
              aria-live="polite"
              className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground"
              role="status"
            >
              If an account exists for this email, you&apos;ll receive a reset
              link shortly.
            </p>
          ) : null} */}

            <Button
              className="h-11 w-full rounded-md text-sm"
              // disabled={isSubmitting}
              type="submit"
            >
              {/* {isSubmitting ? (
                <>
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                  Sending...
                </>
              ) : (
                "Send reset link"
              )} */}
              Send reset link
            </Button>
          </form>
        </div>

        <p className="mt-[30px] text-center text-sm text-muted-foreground">
          Remember your password?{" "}
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/login"
          >
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
};
