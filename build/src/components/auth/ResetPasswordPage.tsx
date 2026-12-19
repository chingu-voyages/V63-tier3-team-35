"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/FormField/FormField";
import { authClient } from "@/lib/auth/client";
import { resetPasswordSchema } from "@/lib/auth/schema";

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

const link =
  "font-medium text-primary underline-offset-4 hover:underline";

function Shell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:px-8">
      <div className="w-full max-w-[440px]">
        <h1 className="mb-[20px] text-center text-3xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        {children}
      </div>
    </section>
  );
}

/** A link that is missing its token, was already used, or is over an hour old */
function LinkExpired() {
  return (
    <Shell title="This link has expired">
      <p className="text-center text-sm text-muted-foreground" role="alert">
        Reset links work once, for one hour.{" "}
        <Link className={link} href="/forgot-password">
          Send a new one
        </Link>
      </p>
    </Shell>
  );
}

/**
 * Where the link in the reset email lands: better-auth checks the token, then
 * redirects here with ?token=… when it is good and ?error=INVALID_TOKEN when
 * it is not (see sendResetPassword in lib/auth/index.ts).
 */
export const ResetPasswordPage = () => {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"form" | "expired" | "done">(
    token && !searchParams.get("error") ? "form" : "expired",
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (data: ResetPasswordFormValues) => {
    const { error } = await authClient
      .resetPassword({ newPassword: data.password, token: token ?? "" })
      .catch(() => ({ error: { code: undefined } }));
    if (!error) return setStatus("done");
    if (error.code === "INVALID_TOKEN") return setStatus("expired");
    setError("root", {
      message: "We couldn't change your password. Please try again.",
    });
  };

  if (status === "expired") return <LinkExpired />;

  if (status === "done")
    return (
      <Shell title="Password changed">
        <p className="text-center text-sm text-muted-foreground" role="status">
          You&apos;ve been signed out everywhere.{" "}
          <Link className={link} href="/login">
            Sign in with your new password
          </Link>
        </p>
      </Shell>
    );

  return (
    <Shell title="Choose a new password">
      <div className="rounded-2xl bg-card p-6">
        <form
          className="space-y-4"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <FormField
            id="password"
            label="New password"
            type="password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            autoFocus
            registration={register("password")}
            error={errors.password?.message}
          />
          <FormField
            id="confirmPassword"
            label="Confirm new password"
            type="password"
            placeholder="Type it again"
            autoComplete="new-password"
            registration={register("confirmPassword")}
            error={errors.confirmPassword?.message}
          />

          {errors.root?.message && (
            <p className="text-xs text-destructive" role="alert">
              {errors.root.message}
            </p>
          )}

          <Button
            className="h-11 w-full rounded-md text-sm"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Saving..." : "Change password"}
          </Button>
        </form>
      </div>
    </Shell>
  );
};
