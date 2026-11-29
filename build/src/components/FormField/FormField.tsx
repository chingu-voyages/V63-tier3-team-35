import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormFieldProps = {
  id: string;
  label: string;
  placeholder: string;
  type?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  error?: string;
  registration: Record<string, unknown>;
};

export const FormField = ({
  id,
  label,
  placeholder,
  type = "text",
  autoComplete,
  autoFocus,
  error,
  registration,
}: FormFieldProps) => {
  return (
    <div className="space-y-2 m-0">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>

      <Input
        {...registration}
        id={id}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        aria-invalid={!!error}
        className="h-10 rounded-md bg-background px-2.5 text-xs mb-1 focus-visible:border-primary focus-visible:ring-primary/30"
      />

      <p className="min-h-[16px] text-xs text-destructive">{error}</p>
    </div>
  );
};
