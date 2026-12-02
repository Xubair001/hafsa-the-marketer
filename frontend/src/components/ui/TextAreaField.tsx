"use client";

import { useId } from "react";
import type { ComponentPropsWithoutRef } from "react";

type TextAreaFieldProps = Omit<ComponentPropsWithoutRef<"textarea">, "id"> & { label: string; error?: string; hint?: string };

export function TextAreaField({ label, error, hint, className = "", ...props }: TextAreaFieldProps) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium uppercase tracking-[0.18em]">{label}</label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        className={`w-full border bg-canvas px-4 py-3 text-base outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20 ${error ? "border-danger" : "border-line"} ${className}`}
        {...props}
      />
      {message && <p id={`${id}-message`} role={error ? "alert" : undefined} className={`text-sm ${error ? "text-danger" : "text-muted"}`}>{message}</p>}
    </div>
  );
}
