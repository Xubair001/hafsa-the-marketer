import type { Metadata } from "next";

import { Container } from "@/components/ui/Container";
import { CartView } from "@/features/cart/components/CartView";

export const metadata: Metadata = { title: "Shopping bag" };

export default function CartPage() {
  return (
    <Container className="py-12">
      <h1 className="mb-10 text-4xl sm:text-5xl">Your bag</h1>
      <CartView />
    </Container>
  );
}
