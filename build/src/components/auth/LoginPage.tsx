"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";

import { loginSchema } from "@/lib/auth/schema";
import { FormField } from "../FormField/FormField";

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    console.log(data);
    // TODO: Add login API request
  };

  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:py-6 sm:px-6">
      <div className="w-full max-w-[440px]">
        <div className="mb-5 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to your account
          </p>
        </div>

        <div className="rounded-2xl bg-card p-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="space-y-4">
              <FormField
                id="email"
                label="Email"
                placeholder="you@example.com"
                autoComplete="email"
                registration={register("email")}
                error={errors.email?.message}
              />

              <FormField
                id="password"
                label="Password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                registration={register("password")}
                error={errors.password?.message}
              />
            </div>

            <div className="flex items-center justify-between gap-4 pb-4 pt-2">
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

            <Button
              className="mb-4 h-11 w-full rounded-md text-sm"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Want to explore without signing in?{" "}
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="/#guest-access"
              >
                Continue as a guest
              </Link>
            </p>
          </form>
        </div>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/signup"
          >
            Sign up
          </Link>
        </p>
      </div>
    </section>
  );
};
