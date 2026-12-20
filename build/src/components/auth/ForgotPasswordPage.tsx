"use client";

import Link from "next/link";
import { useState } from "react";

import { useForm } from "react-hook-form";

import { z } from "zod";

import { FormField } from "../FormField/FormField";
import { Button } from "@/components/ui/button";

import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth/client";
import { forgotPasswordSchema } from "@/lib/auth/schema";

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const ForgotPasswordPage = () => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  // The address a link was requested for, once it has been
  const [sentTo, setSentTo] = useState<string | null>(null);

  const onSubmit = async (data: ForgotPasswordFormValues) => {
    const { error } = await authClient
      .requestPasswordReset({ email: data.email, redirectTo: "/reset-password" })
      .catch(() => ({ error: { status: 0 } }));
    if (error) {
      setError("root", {
        message:
          error.status === 429
            ? "Too many attempts. Wait a minute and try again."
            : "We couldn't send the link. Please try again.",
      });
      return;
    }
    setSentTo(data.email);
  };

  // The same answer whether or not the address has an account, so this page
  // cannot be used to find out who has signed up
  if (sentTo)
    return (
      <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:py-8 sm:px-8">
        <div className="w-full max-w-[440px] text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Check your email
          </h1>
          <p className="mt-2 text-sm text-muted-foreground" role="status">
            If there&apos;s an account for{" "}
            <span className="font-medium text-foreground">{sentTo}</span>,
            we&apos;ve sent it a link to reset the password. The link works for
            one hour.
          </p>
          <p className="mt-[20px] text-sm text-muted-foreground">
            <Link
              className="font-medium text-primary underline-offset-4 hover:underline"
              href="/login"
            >
              Back to sign in
            </Link>
          </p>
        </div>
      </section>
    );

  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:py-8 sm:px-8">
      <div className="w-full max-w-[440px]">
        <div className="mb-[20px] text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Forgot password?
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a reset link
          </p>
        </div>

        <div className="rounded-2xl bg-card p-6">
          <form
            className="space-y-5"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <FormField
              id="email"
              label="Email"
              placeholder="you@example.com"
              autoComplete="email"
              registration={register("email")}
              error={errors.email?.message}
            />

            {errors.root?.message && (
              <p className="text-xs text-destructive" role="alert">
                {errors.root.message}
              </p>
            )}

            <Button
              className="h-11 w-full rounded-md text-sm mt-2"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        </div>

        <p className="mt-[20px] text-center text-sm text-muted-foreground">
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
