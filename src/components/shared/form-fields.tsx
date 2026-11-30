"use client";

import type { ReactNode } from "react";
import { Controller, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MutationResult } from "@/lib/master-data";
import { cn } from "@/lib/utils";

interface BaseProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  name: Path<T>;
  label: string;
  description?: ReactNode;
  className?: string;
}

function useFieldError<T extends FieldValues>(form: UseFormReturn<T>, name: Path<T>) {
  return form.getFieldState(name, form.formState).error?.message;
}

export function TextField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  className,
  ...input
}: BaseProps<T> & Omit<React.ComponentProps<typeof Input>, "form" | "name">) {
  const error = useFieldError(form, name);
  const id = `f-${name}`;
  return (
    <Field data-invalid={!!error} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} aria-invalid={!!error} {...input} {...form.register(name)} />
      {description && !error ? <FieldDescription>{description}</FieldDescription> : null}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

export function SelectField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  className,
  options,
  placeholder = "Select…",
}: BaseProps<T> & { options: readonly { value: string; label: string; disabled?: boolean }[]; placeholder?: string }) {
  const error = useFieldError(form, name);
  const id = `f-${name}`;
  return (
    <Field data-invalid={!!error} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <Select value={field.value ?? ""} onValueChange={field.onChange}>
            <SelectTrigger id={id} className="w-full" aria-invalid={!!error} onBlur={field.onBlur}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {description && !error ? <FieldDescription>{description}</FieldDescription> : null}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

/** Multi-select as a checklist — facility lists are short (§6). */
export function ChecklistField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  className,
  options,
}: BaseProps<T> & { options: readonly { value: string; label: string; hint?: string }[] }) {
  const error = useFieldError(form, name);
  return (
    <Field data-invalid={!!error} className={className}>
      <span className="text-sm leading-snug font-medium">{label}</span>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => {
          const selected: string[] = field.value ?? [];
          return (
            <div
              role="group"
              aria-label={label}
              className={cn(
                "grid max-h-56 gap-1 overflow-y-auto rounded-xl border bg-background/30 p-1.5",
                error ? "border-destructive" : "border-input"
              )}
            >
              {options.length === 0 ? (
                <p className="p-2 text-sm text-muted-foreground">No options available</p>
              ) : (
                options.map((o) => {
                  const checked = selected.includes(o.value);
                  return (
                    <label
                      key={o.value}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) =>
                          field.onChange(c ? [...selected, o.value] : selected.filter((v) => v !== o.value))
                        }
                      />
                      <span className="flex-1">{o.label}</span>
                      {o.hint ? <span className="text-xs text-muted-foreground">{o.hint}</span> : null}
                    </label>
                  );
                })
              )}
            </div>
          );
        }}
      />
      {description && !error ? <FieldDescription>{description}</FieldDescription> : null}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

/**
 * Routes an API-style result back into the form: field conflicts appear
 * under the field, anything else as a toast. Returns true on success.
 */
export function applyResult<T extends FieldValues>(form: UseFormReturn<T>, result: MutationResult): boolean {
  if (result.ok) return true;
  if (result.field) form.setError(result.field as Path<T>, { message: result.error }, { shouldFocus: true });
  else toast.error(result.error);
  return false;
}
