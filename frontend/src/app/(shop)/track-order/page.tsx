import type { Metadata } from "next";

import { Container } from "@/components/ui/Container";
import { TrackOrderForm } from "@/features/orders/components/TrackOrderForm";

export const metadata: Metadata = {
  title: "Track your order",
  description: "See where your Hafsa order is, using the order number and email from your confirmation.",
};

export default function TrackOrderPage() {
  return (
    <Container className="max-w-xl py-16">
      <header className="mb-8 text-center">
        <p className="mb-3 text-xs uppercase tracking-[0.3em] text-accent-strong">Order status</p>
        <h1 className="text-4xl sm:text-5xl">Track your order</h1>
        <p className="mt-4 text-muted">Enter the order number and email from your confirmation message.</p>
      </header>
      <TrackOrderForm />
    </Container>
  );
}
