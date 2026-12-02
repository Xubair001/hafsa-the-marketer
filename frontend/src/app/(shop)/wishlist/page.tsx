import type { Metadata } from "next";

import { Container } from "@/components/ui/Container";
import { WishlistView } from "@/features/wishlist/components/WishlistView";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false, follow: true } };

export default function WishlistPage() {
  return (
    <Container className="py-12">
      <h1 className="mb-10 text-4xl sm:text-5xl">Your wishlist</h1>
      <WishlistView />
    </Container>
  );
}
