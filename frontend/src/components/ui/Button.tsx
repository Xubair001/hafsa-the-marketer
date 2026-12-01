import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

type Variant = "primary" | "outline" | "ghost";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-ink text-canvas hover:bg-accent-strong border border-ink hover:border-accent-strong",
  outline: "border border-ink text-ink hover:bg-ink hover:text-canvas",
  ghost: "text-ink hover:text-accent-strong",
};

const BASE_CLASSES =
  "inline-flex items-center justify-center gap-2 px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] transition-colors disabled:cursor-not-allowed disabled:opacity-50";

type ButtonLinkProps = ComponentPropsWithoutRef<typeof Link> & { variant?: Variant };

/** A link that looks like a button. Use this for navigation; use <button> for actions. */
export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return <Link className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`} {...props} />;
}

type ButtonProps = ComponentPropsWithoutRef<"button"> & { variant?: Variant };

export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`} {...props} />;
}
