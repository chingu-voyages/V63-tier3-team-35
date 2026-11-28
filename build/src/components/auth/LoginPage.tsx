"use client";

import Link from "next/link";
import Image from "next/image";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const LoginPage = () => {
  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-12 sm:px-8">
      <div className="w-full max-w-[440px]">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center">
            <Image
              src="/logo_orange.svg"
              alt="Eventrix"
              width={48}
              height={48}
            />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to your account
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
          <form className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                autoComplete="email"
                autoFocus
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
                autoComplete="current-password"
                className="h-9 rounded-md bg-background px-2.5 text-xs"
                id="password"
                name="password"
                placeholder="Enter your password"
                required
                type="password"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <input
                  className="size-4 rounded border-border accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                  name="rememberMe"
                  type="checkbox"
                />
                Remember me
              </label>
              <Link
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                href="/forgot-password"
              >
                Forgot password?
              </Link>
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

            <Button className="h-11 w-full text-sm font-semibold" type="submit">
              {/* {isSubmitting ? (
                <>
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight aria-hidden="true" />
                </>
              )} */}
              <>Sign in</>
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              No account?{" "}
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="/registration"
              >
                Sign up
              </Link>
            </p>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Want to explore without signing in?{" "}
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
};
