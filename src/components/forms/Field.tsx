import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Labelled input with an optional hint and server-side error messages. */
export function Field({
  label,
  name,
  hint,
  errors,
  className,
  multiline,
  ...props
}: ComponentProps<"input"> & {
  label: string;
  name: string;
  hint?: string;
  errors?: string[];
  multiline?: boolean;
}) {
  const id = props.id ?? `field-${name}`;
  const describedBy = errors?.length ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          name={name}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
          className="field min-h-28 resize-y"
          defaultValue={props.defaultValue as string | undefined}
          placeholder={props.placeholder}
          maxLength={props.maxLength}
        />
      ) : (
        <input
          id={id}
          name={name}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
          className="field"
          {...props}
        />
      )}
      {errors?.length ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {errors.join(" ")}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
