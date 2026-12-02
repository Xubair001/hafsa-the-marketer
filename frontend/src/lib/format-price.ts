/** Formats an amount stored in minor units (paisa, cents) for display. */
export function formatPrice(amountMinor: number, currency = "PKR"): string {
  const amount = amountMinor / 100;
  if (currency === "PKR") {
    return `Rs.${amount.toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}
