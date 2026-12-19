"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useForm } from "react-hook-form";

import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Controller } from "react-hook-form";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/FormField/FormField";

import { authClient } from "@/lib/auth/client";
import { claimGuestWorkspace } from "@/lib/auth/actions";
import { signupSchema } from "@/lib/auth/schema";

type SignupFormValues = z.infer<typeof signupSchema>;

export const SignupPage = () => {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
    control,
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      referralSource: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
  });

  const onSubmit = async (data: SignupFormValues) => {
    const { error } = await authClient.signUp.email({
      name: data.name,
      email: data.email,
      password: data.password,
      referralSource: data.referralSource || "Unknown",
    });
    if (error) {
      if (error.code?.startsWith("USER_ALREADY_EXISTS"))
        setError("email", {
          message: "An account with this email already exists. Log in instead.",
        });
      else
        setError("root", {
          message: "We couldn't create your account. Please try again.",
        });
      return;
    }
    // "Save workspace": a guest's workspace becomes this account's
    await claimGuestWorkspace().catch((claimError) =>
      console.error("claimGuestWorkspace failed", claimError),
    );
    // Signing up also signs you in, so the workspace is ready to open
    router.push("/events");
  };

  return (
    <section className="flex w-full flex-1 items-center justify-center bg-background px-5 py-8 sm:py-6 sm:px-6">
      <div className="w-full max-w-[440px]">
        <div className="mb-[20px] text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Create an account
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Start your free trial today
          </p>
        </div>

        <div className="rounded-2xl bg-card p-6">
          <form
            className="space-y-2"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <FormField
              id="name"
              label="Name"
              placeholder="John"
              autoComplete="given-name"
              autoFocus
              registration={register("name")}
              error={errors.name?.message}
            />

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
              placeholder="At least 8 characters"
              autoComplete="new-password"
              registration={register("password")}
              error={errors.password?.message}
            />

            <FormField
              id="confirmPassword"
              label="Confirm password"
              type="password"
              placeholder="Repeat your password"
              autoComplete="new-password"
              registration={register("confirmPassword")}
              error={errors.confirmPassword?.message}
            />

            <div className="space-y-1 mb-6">
              <Label
                htmlFor="referralSource"
                className="text-sm font-medium gap-1"
              >
                How did you hear about us?
                <span className="text-xs text-muted-foreground">
                  (Optional)
                </span>
              </Label>

              <Controller
                name="referralSource"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="referralSource"
                      className="h-10 w-full rounded-md bg-background px-2.5 text-xs"
                    >
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="Email">Email</SelectItem>
                      <SelectItem value="Social media">Social media</SelectItem>
                      <SelectItem value="Referral">Referral</SelectItem>
                      <SelectItem value="Website">Website</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-muted-foreground">
                <input
                  {...register("terms")}
                  aria-invalid={!!errors.terms}
                  className="mt-0.5 size-4 shrink-0 rounded border-border accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                  type="checkbox"
                />
                <span>I agree to the Terms and Privacy Policy</span>
              </label>
              <p className="min-h-[16px] text-xs text-destructive">
                {errors.terms?.message}
              </p>
            </div>

            {errors.root?.message && (
              <p className="pb-1 text-xs text-destructive" role="alert">
                {errors.root.message}
              </p>
            )}

            <Button
              className="h-10 w-full rounded-md text-sm mb-4"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Creating account..." : "Create account"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Want to explore without signing up?{" "}
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="/#guest-access"
              >
                Continue as a guest
              </Link>
            </p>
          </form>
        </div>

        <p className="mt-[20px] text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/login"
          >
            Log in
          </Link>
        </p>
      </div>
    </section>
  );
};
