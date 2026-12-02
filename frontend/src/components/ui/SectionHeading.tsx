import Link from "next/link";

type SectionHeadingProps = {
  title: string;
  eyebrow?: string;
  action?: { href: string; label: string };
};

export function SectionHeading({ title, eyebrow, action }: SectionHeadingProps) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-xs uppercase tracking-[0.25em] text-accent-strong">{eyebrow}</p>}
        <h2 className="text-3xl sm:text-4xl">{title}</h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className="shrink-0 border-b border-accent pb-0.5 text-xs uppercase tracking-[0.2em] transition-colors hover:text-accent-strong"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
