const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Karachi",
});

export function formatDateTime(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

/** Rupees typed in a form (e.g. "14,500") to the paisa the API stores. */
export function rupeesToMinor(value: string): number | null {
  const cleaned = value.replace(/[,\s]/g, "");
  if (cleaned === "") return null;
  const rupees = Number(cleaned);
  return Number.isFinite(rupees) && rupees >= 0 ? Math.round(rupees * 100) : null;
}

export function minorToRupees(minor: number | null | undefined): string {
  return minor == null ? "" : String(minor / 100);
}
