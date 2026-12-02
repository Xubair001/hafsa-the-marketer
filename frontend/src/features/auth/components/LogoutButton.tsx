"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";

import { resetWishlist } from "@/features/wishlist/wishlist-store";

import { logout } from "../api/auth-requests";

export function LogoutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleClick() {
    setIsPending(true);
    try {
      await logout();
      resetWishlist();
      router.push("/");
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} isLoading={isPending}>
      {isPending ? "Signing out..." : "Sign out"}
    </Button>
  );
}
