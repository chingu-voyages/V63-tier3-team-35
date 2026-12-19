"use client";

import { z } from "zod";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { guestAccessSchema } from "@/lib/auth/schema";

import { useHomePage } from "./hooks/useHomePage";

export type GuestAccessFormValues = z.infer<typeof guestAccessSchema>;

export const GuestAccessForm = () => {
  const { handleSubmit: submitGuestAccess } = useHomePage();

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<GuestAccessFormValues>({
    resolver: zodResolver(guestAccessSchema),
    defaultValues: {
      organization: "",
      role: undefined,
      dataset: "sample",
    },
  });

  const onSubmit = async (data: GuestAccessFormValues) => {
    const message = await submitGuestAccess(data);
    if (message) setError("root", { message });
  };

  return (
    <Card id="guest-access" className="w-full bg-card py-0">
      <CardHeader className="gap-0 px-5 pt-5 pb-0 sm:px-6 sm:pt-6">
        <CardTitle className="text-sm leading-tight font-black">
          Instant Guest Access
        </CardTitle>
        <CardDescription className="mt-1 border-b border-border pb-3 text-xs leading-relaxed">
          No credit card or permanent signup required for trial
        </CardDescription>
      </CardHeader>

      <CardContent className="px-5 pt-4 pb-4 sm:px-6">
        <form
          className="space-y-3"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <div className="space-y-1 mb-1">
            <Label htmlFor="organization" className="text-xs font-bold">
              Organization Name
            </Label>
            <Input
              {...register("organization")}
              id="organization"
              placeholder="Acme Tech Corp"
              aria-invalid={!!errors.organization}
              className="h-10 rounded-md bg-background px-2.5 text-xs focus-visible:border-primary focus-visible:ring-primary/30"
            />
            <p className="min-h-[16px] text-xs text-destructive" role="alert">
              {errors.organization?.message ?? ""}
            </p>
          </div>

          <div className="space-y-1 mb-1">
            <Label htmlFor="role" className="text-xs font-bold">
              Your Role
            </Label>
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="role"
                    aria-invalid={!!errors.role}
                    className="h-10 w-full rounded-md bg-background px-2.5 text-xs"
                  >
                    <SelectValue placeholder="Marketing Lead / Organizer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Marketing Lead">
                      Marketing Lead
                    </SelectItem>
                    <SelectItem value="Organizer">Organizer</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            <p className="min-h-[16px] text-xs text-destructive" role="alert">
              {errors.role?.message ?? ""}
            </p>
          </div>

          {/* Dataset */}
          <div className="space-y-1.5">
            <p className="text-xs leading-tight font-bold">
              Trial Dataset Option
            </p>
            <Controller
              name="dataset"
              control={control}
              render={({ field }) => (
                <RadioGroup
                  aria-label="Trial Dataset Option"
                  value={field.value}
                  onValueChange={field.onChange}
                  className="gap-1"
                >
                  <Label
                    htmlFor="dataset-sample"
                    className="flex cursor-pointer items-center gap-2 text-xs leading-relaxed text-muted-foreground has-[[data-checked]]:text-foreground"
                  >
                    <RadioGroupItem id="dataset-sample" value="sample" />
                    <span>
                      Pre-load sample tech summit data (350+ attendees)
                    </span>
                  </Label>

                  <Label
                    htmlFor="dataset-empty"
                    className="flex cursor-pointer items-center gap-2 text-xs leading-relaxed text-muted-foreground has-[[data-checked]]:text-foreground"
                  >
                    <RadioGroupItem id="dataset-empty" value="empty" />
                    <span>Start with empty workspace</span>
                  </Label>
                </RadioGroup>
              )}
            />
            <p className="min-h-[16px] text-xs text-destructive" role="alert">
              {errors.dataset?.message ?? ""}
            </p>
          </div>

          {errors.root?.message && (
            <p className="text-xs text-destructive" role="alert">
              {errors.root.message}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="h-10 w-full text-xs"
          >
            {isSubmitting ? "PLEASE WAIT..." : "CONTINUE AS GUEST"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
