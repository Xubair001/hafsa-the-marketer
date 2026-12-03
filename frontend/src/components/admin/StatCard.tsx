import Link from "next/link";

type StatCardProps = {
  label: string;
  value: string;
  note?: string;
  /** Percent change against the period before; shown as a small coloured arrow. */
  trend?: number | null;
  href?: string;
};

const BASE = "block rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";

/** One headline number. Links to the list behind it when `href` is given. */
export function StatCard({ label, value, note, trend, href }: StatCardProps) {
  const body = (
    <>
      <p className="text-xs uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl leading-none">{value}</p>
      <p className="mt-2 flex items-center gap-2 text-sm text-muted">
        {trend != null && (
          <span className={`font-medium ${trend >= 0 ? "text-success" : "text-danger"}`}>
            {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}%
          </span>
        )}
        {note}
      </p>
    </>
  );
  return href ? (
    <Link href={href} className={`${BASE} transition-colors hover:border-ink`}>{body}</Link>
  ) : (
    <div className={BASE}>{body}</div>
  );
}
