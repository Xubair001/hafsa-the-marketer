import type { ReactNode } from "react";

export const CARD_CLASSES = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";

type CardProps = { title?: string; titleId?: string; action?: ReactNode; children: ReactNode; className?: string };

/** A white panel with an optional heading and a quiet link or button on the right. */
export function Card({ title, titleId, action, children, className = "" }: CardProps) {
  return (
    <section aria-labelledby={title ? titleId : undefined} className={`${CARD_CLASSES} ${className}`}>
      {title && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id={titleId} className="text-xl">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">{children}</p>;
}
