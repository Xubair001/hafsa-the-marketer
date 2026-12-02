import { formatPrice } from "@/lib/format-price";

import type { DashboardSummary } from "../types";

/** Seven simple bars: one per day. Plain HTML so it is accessible and needs no chart library. */
export function SalesBars({ days, currency }: { days: DashboardSummary["sales_last_7_days"]; currency: string }) {
  const max = Math.max(...days.map((day) => day.revenue_minor), 1);
  return (
    <ul className="flex h-40 items-end gap-3" aria-label="Sales over the last 7 days">
      {days.map((day) => {
        const label = new Date(day.date).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
        return (
          <li key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <div
              className="w-full bg-accent/70"
              style={{ height: `${Math.max((day.revenue_minor / max) * 100, day.revenue_minor ? 4 : 0)}%` }}
              title={`${label}: ${formatPrice(day.revenue_minor, currency)} from ${day.orders} orders`}
              role="img"
              aria-label={`${label}: ${formatPrice(day.revenue_minor, currency)}, ${day.orders} orders`}
            />
            <span className="text-xs text-muted">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
