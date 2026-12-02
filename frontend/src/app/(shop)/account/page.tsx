import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser, getMyAddresses } from "@/features/auth/api/get-session";
import { getMyOrders } from "@/features/orders/api/get-orders";
import { formatPrice } from "@/lib/format-price";
import Link from "next/link";
import { LogoutButton } from "@/features/auth/components/LogoutButton";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <Container className="max-w-3xl py-16">
      <Suspense fallback={<Skeleton className="h-64" />}>
        <AccountContent />
      </Suspense>
    </Container>
  );
}

async function AccountContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [addresses, orders] = await Promise.all([getMyAddresses(), getMyOrders()]);

  return (
    <>
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs uppercase tracking-[0.25em] text-accent-strong">My account</p>
          <h1 className="text-4xl">Hello, {user.full_name || user.email}</h1>
          <p className="mt-1 text-sm text-muted">{user.email}</p>
        </div>
        <LogoutButton />
      </header>

      <section aria-labelledby="orders-heading" className="mb-10 border-t border-line pt-8">
        <h2 id="orders-heading" className="mb-4 text-2xl">
          My orders
        </h2>
        {orders.length === 0 ? (
          <p className="text-sm text-muted">You have not placed any orders yet.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line text-sm">
            {orders.map((order) => (
              <li key={order.public_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={`/orders/${order.public_id}`} className="font-medium hover:text-accent-strong">
                  {order.number}
                </Link>
                <span className="text-muted">
                  {order.item_count} {order.item_count === 1 ? "item" : "items"} &middot; {order.status_label}
                </span>
                <span>{formatPrice(order.total_minor, order.currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="addresses-heading" className="border-t border-line pt-8">
        <h2 id="addresses-heading" className="mb-4 text-2xl">
          Saved addresses
        </h2>
        {addresses.length === 0 ? (
          <p className="text-sm text-muted">No saved addresses yet. You can add one at checkout.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {addresses.map((address) => (
              <li key={address.id} className="border border-line p-4 text-sm">
                <p className="font-medium">
                  {address.recipient_name}
                  {address.is_default && (
                    <span className="ml-2 text-xs uppercase tracking-[0.15em] text-accent-strong">Default</span>
                  )}
                </p>
                <p className="text-muted">
                  {address.line_1}, {address.city}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
