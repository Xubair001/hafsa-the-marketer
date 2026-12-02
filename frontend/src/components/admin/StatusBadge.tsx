const TONES: Record<string, string> = {
  pending: "bg-accent/15 text-accent-strong",
  confirmed: "bg-ink/10 text-ink",
  packed: "bg-ink/10 text-ink",
  shipped: "bg-ink/10 text-ink",
  delivered: "bg-success/15 text-success",
  cancelled: "bg-danger/10 text-danger",
  returned: "bg-danger/10 text-danger",
  draft: "bg-accent/15 text-accent-strong",
  active: "bg-success/15 text-success",
  archived: "bg-ink/10 text-muted",
  paid: "bg-success/15 text-success",
  refunded: "bg-danger/10 text-danger",
};

export function StatusBadge({ value, label }: { value: string; label?: string }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${TONES[value] ?? "bg-ink/10 text-ink"}`}
    >
      {label ?? value}
    </span>
  );
}
