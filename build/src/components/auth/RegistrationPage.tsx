"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Image from "next/image";

type SignUpResponse = {
  message?: string;
  error?: string | { message?: string };
};

export function RegistrationPage() {
  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:px-8">
      <div className="w-full max-w-[440px]">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center">
            <Image
              src="/logo_orange.svg"
              alt="Eventrix"
              width={48}
              height={48}
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Create an account
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Start your free trial today
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <form className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="firstName" className="text-sm font-medium">
                  First name
                </Label>
                <Input
                  autoComplete="given-name"
                  autoFocus
                  className="h-9 rounded-md bg-background px-2.5 text-xs"
                  id="firstName"
                  name="firstName"
                  placeholder="John"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" className="text-sm font-medium">
                  Last name
                </Label>
                <Input
                  autoComplete="family-name"
                  className="h-9 rounded-md bg-background px-2.5 text-xs"
                  id="lastName"
                  name="lastName"
                  placeholder="Doe"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                autoComplete="email"
                className="h-9 rounded-md bg-background px-2.5 text-xs"
                id="email"
                name="email"
                placeholder="you@example.com"
                required
                type="email"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <Input
                autoComplete="new-password"
                className="h-9 rounded-md bg-background px-2.5 text-xs"
                id="password"
                minLength={8}
                name="password"
                placeholder="At least 8 characters"
                required
                type="password"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2 text-sm text-muted-foreground">
              <input
                className="mt-0.5 size-4 shrink-0 rounded border-border accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                name="terms"
                required
                type="checkbox"
              />
              <span>I agree to the Terms and Privacy Policy</span>
            </label>

            {/* {errorMessage ? (
              <p
                aria-live="polite"
                className="rounded-lg bg-[hsl(var(--vt-danger-surface))] px-3 py-2 text-sm text-[hsl(var(--vt-danger-text))]"
                role="alert"
              >
                {errorMessage}
              </p>
            ) : null} */}

            <Button className="h-11 w-full text-sm font-semibold" type="submit">
              {/* {isSubmitting ? (
                <>
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )} */}
              Create account
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="/login"
              >
                Sign in
              </Link>
            </p>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Want to explore without signing up?{" "}
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/#guest-access"
          >
            Continue as a guest
          </Link>
        </p>
      </div>
    </section>
  );
}
