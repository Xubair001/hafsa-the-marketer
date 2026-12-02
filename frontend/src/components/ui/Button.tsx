import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

/**
 * The shop's buttons. Everything pressable is built from these, so hover, press, focus,
 * loading and disabled all look and feel the same everywhere.
 *
 * - Button / ButtonLink: the main call-to-action buttons (labels are small, spaced capitals)
 * - IconButton: round or square buttons that hold only an icon
 * - TextButton: a quiet text-only action, such as "Remove"
 * - Chip: a choice that can be selected, such as a size
 */

export type ButtonVariant = "primary" | "outline" | "quiet" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap border font-medium uppercase " +
  "transition-[color,background-color,border-color,box-shadow,transform] duration-200 " +
  "active:translate-y-px aria-disabled:cursor-not-allowed aria-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, string> = {
  // Dark and solid. On hover it warms to gold and lifts a little.
  primary:
    "border-ink bg-ink text-canvas not-disabled:not-aria-disabled:hover:-translate-y-px not-disabled:not-aria-disabled:hover:border-accent-strong " +
    "not-disabled:not-aria-disabled:hover:bg-accent-strong not-disabled:not-aria-disabled:hover:shadow-lift",
  // Outlined. On hover it fills in.
  outline:
    "border-ink bg-transparent text-ink not-disabled:not-aria-disabled:hover:bg-ink not-disabled:not-aria-disabled:hover:text-canvas",
  // Soft cream block for secondary actions that should not compete with the main one.
  quiet:
    "border-line bg-surface text-ink not-disabled:not-aria-disabled:hover:border-ink not-disabled:not-aria-disabled:hover:bg-line/60",
  // For actions that cannot be undone: calm until hovered, then clearly red.
  danger:
    "border-danger bg-transparent text-danger not-disabled:not-aria-disabled:hover:bg-danger not-disabled:not-aria-disabled:hover:text-canvas",
  // No box at all, just text that warms on hover.
  ghost:
    "border-transparent bg-transparent text-ink not-disabled:not-aria-disabled:hover:text-accent-strong",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-4 py-2 text-[0.68rem] tracking-[0.16em]",
  md: "min-h-11 px-7 py-3 text-xs tracking-[0.18em]",
  lg: "min-h-13 px-9 py-4 text-[0.8rem] tracking-[0.2em]",
};

type StyleOptions = { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean };

export function buttonClasses({ variant = "primary", size = "md", fullWidth = false }: StyleOptions = {}): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${fullWidth ? "w-full" : ""}`;
}

function Spinner() {
  return (
    <svg aria-hidden className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}

type ButtonProps = ComponentPropsWithoutRef<"button"> &
  StyleOptions & {
    /** Shows a spinner, tells screen readers it is busy, and stops further presses. */
    isLoading?: boolean;
  };

export function Button({
  variant,
  size,
  fullWidth,
  isLoading = false,
  className = "",
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`${buttonClasses({ variant, size, fullWidth })} ${className}`}
      {...props}
    >
      {isLoading && <Spinner />}
      {children}
    </button>
  );
}

type ButtonLinkProps = ComponentPropsWithoutRef<typeof Link> & StyleOptions;

/** A link that looks like a button. Use this for going somewhere; use <Button> for doing something. */
export function ButtonLink({ variant, size, fullWidth, className = "", ...props }: ButtonLinkProps) {
  return <Link className={`${buttonClasses({ variant, size, fullWidth })} ${className}`} {...props} />;
}

type IconButtonProps = ComponentPropsWithoutRef<"button"> & {
  /** Required: an icon alone says nothing to a screen reader. */
  "aria-label": string;
  appearance?: "plain" | "outline" | "overlay";
  size?: "sm" | "md" | "lg";
  round?: boolean;
};

const ICON_APPEARANCE = {
  plain: "text-ink not-disabled:hover:text-accent-strong",
  outline: "border border-line text-ink not-disabled:hover:border-ink not-disabled:hover:bg-ink not-disabled:hover:text-canvas",
  // Sits on top of a photo: a soft cream disc that grows slightly when hovered.
  overlay:
    "bg-canvas/90 text-ink shadow-soft backdrop-blur-sm not-disabled:hover:scale-110 not-disabled:hover:bg-canvas not-disabled:hover:text-accent-strong",
};
const ICON_SIZES = { sm: "h-8 w-8", md: "h-10 w-10", lg: "h-12 w-12" };

export function IconButton({
  appearance = "plain",
  size = "md",
  round = true,
  className = "",
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center transition-[color,background-color,border-color,transform] duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
        round ? "rounded-full" : ""
      } ${ICON_SIZES[size]} ${ICON_APPEARANCE[appearance]} ${className}`}
      {...props}
    />
  );
}

type TextButtonProps = ComponentPropsWithoutRef<"button"> & { tone?: "default" | "danger" };

/** A quiet, text-only action ("Remove", "Edit"). Underlines on hover. */
export function TextButton({ tone = "default", className = "", type = "button", ...props }: TextButtonProps) {
  const toneClasses =
    tone === "danger"
      ? "text-danger/90 not-disabled:hover:text-danger"
      : "text-muted not-disabled:hover:text-ink";
  return (
    <button
      type={type}
      className={`text-xs font-medium uppercase tracking-[0.15em] underline-offset-4 transition-colors duration-200 not-disabled:hover:underline disabled:cursor-not-allowed disabled:opacity-50 ${toneClasses} ${className}`}
      {...props}
    />
  );
}

type ChipProps = ComponentPropsWithoutRef<"button"> & { selected?: boolean };

/** A choice that can be picked, such as a size. Shows clearly when selected, and when unavailable. */
export function Chip({ selected = false, className = "", type = "button", ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`inline-flex min-h-11 min-w-14 items-center justify-center border px-4 py-2.5 text-sm transition-[color,background-color,border-color,transform] duration-200 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:line-through ${
        selected
          ? "border-ink bg-ink text-canvas"
          : "border-line bg-canvas text-ink not-disabled:hover:border-ink not-disabled:hover:bg-surface"
      } ${className}`}
      {...props}
    />
  );
}
