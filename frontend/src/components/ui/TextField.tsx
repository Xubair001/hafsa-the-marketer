"use client";

import { useId } from "react";
import type { ComponentPropsWithoutRef } from "react";

type TextFieldProps = Omit<ComponentPropsWithoutRef<"input">, "id"> & {
  label: string;
  error?: string;
  hint?: string;
};

/** A labelled input with an accessible error message. */
export function TextField({ label, error, hint, className = "", ...inputProps }: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium uppercase tracking-[0.18em]">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={`w-full border bg-canvas px-4 py-3 text-base outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20 placeholder:text-muted/60 ${
          error ? "border-danger" : "border-line"
        } ${className}`}
        {...inputProps}
      />
      {message && (
        <p id={messageId} role={error ? "alert" : undefined} className={`text-sm ${error ? "text-danger" : "text-muted"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
