import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser } from "@/features/auth/api/get-session";
import { CartView } from "@/features/cart/components/CartView";

export const metadata: Metadata = { title: "Shopping bag" };

export default function CartPage() {
  return (
    <Container className="py-12">
      <h1 className="mb-10 text-4xl sm:text-5xl">Your bag</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <SignedInBag />
      </Suspense>
    </Container>
  );
}

/** The bag belongs to a signed-in customer; everyone else is sent to sign in and brought back. */
async function SignedInBag() {
  if (!(await getCurrentUser())) redirect("/login?next=/cart&reason=bag");
  return <CartView />;
}
