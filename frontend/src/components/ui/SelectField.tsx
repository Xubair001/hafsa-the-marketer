"use client";

import { useId } from "react";
import type { ComponentPropsWithoutRef } from "react";

type SelectFieldProps = Omit<ComponentPropsWithoutRef<"select">, "id"> & {
  label: string;
  error?: string;
  options: { value: string | number; label: string }[];
  placeholder?: string;
};

export function SelectField({ label, error, options, placeholder, className = "", ...selectProps }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium uppercase tracking-[0.18em]">{label}</label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`w-full border bg-canvas px-4 py-3 text-base outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20 ${error ? "border-danger" : "border-line"} ${className}`}
        {...selectProps}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
