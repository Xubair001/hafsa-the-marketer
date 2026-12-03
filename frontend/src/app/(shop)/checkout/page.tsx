import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser, getMyAddresses } from "@/features/auth/api/get-session";
import { CheckoutForm, type CheckoutPrefill } from "@/features/orders/components/CheckoutForm";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <Container className="py-12">
      <h1 className="mb-10 text-4xl sm:text-5xl">Checkout</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CheckoutContent />
      </Suspense>
    </Container>
  );
}

/** Buying needs an account: others are sent to sign in. Customers get their details filled in. */
async function CheckoutContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/checkout&reason=bag");
  const addresses = await getMyAddresses();
  const address = addresses.find((candidate) => candidate.is_default) ?? addresses[0];
  const prefill: CheckoutPrefill = {
    email: user.email,
    phone_number: user.phone_number ?? address?.phone_number,
    recipient_name: address?.recipient_name ?? user.full_name,
    line_1: address?.line_1,
    line_2: address?.line_2,
    city: address?.city,
    state_or_province: address?.state_or_province,
    postal_code: address?.postal_code,
  };
  return <CheckoutForm prefill={prefill} canSaveAddress />;
}
