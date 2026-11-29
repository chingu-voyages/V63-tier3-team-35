"use client";

import Link from "next/link";
import { FormField } from "../FormField/FormField";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

import { forgotPasswordSchema } from "@/lib/auth/schema";

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const ForgotPasswordPage = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (data: ForgotPasswordFormValues) => {
    console.log(data);
    // TODO: Add forgot password API request
  };

  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:py-8 sm:px-8">
      <div className="w-full max-w-[440px]">
        <div className="mb-[20px] text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Forgot password?
          </h1>

          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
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

            <Button
              className="h-11 w-full rounded-md text-sm mt-2"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                  Sending...
                </>
              ) : (
                "Send reset link"
              )}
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
