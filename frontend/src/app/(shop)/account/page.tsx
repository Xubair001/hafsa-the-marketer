import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser, getMyAddresses } from "@/features/auth/api/get-session";
import { getMyOrders } from "@/features/orders/api/get-orders";
import { formatPrice } from "@/lib/format-price";
import Link from "next/link";
import { AddressBook } from "@/features/auth/components/AddressBook";
import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { ProfileForm } from "@/features/auth/components/ProfileForm";
import { ButtonLink } from "@/components/ui/Button";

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
        <div className="flex flex-wrap items-center gap-3">
          {user.is_staff && <ButtonLink href="/admin" size="sm">Open admin dashboard</ButtonLink>}
          <LogoutButton />
        </div>
      </header>

      <section aria-labelledby="profile-heading" className="mb-10 border-t border-line pt-8">
        <h2 id="profile-heading" className="mb-4 text-2xl">My details</h2>
        <ProfileForm user={user} />
      </section>

      <section aria-labelledby="orders-heading" className="mb-10 border-t border-line pt-8">
        <h2 id="orders-heading" className="mb-4 text-2xl">
          My orders
        </h2>
        {orders.length === 0 ? (
          <p className="text-sm text-muted">
            You have not placed any orders yet.{" "}
            <Link href="/collections/all?ordering=-newest" className="border-b border-accent text-ink">Start shopping</Link>
          </p>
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
                <span className="flex w-full gap-4 text-xs sm:w-auto">
                  <Link href={`/orders/${order.public_id}`} className="border-b border-accent hover:text-accent-strong">Track</Link>
                  <Link href={`/orders/${order.public_id}/invoice`} className="border-b border-accent hover:text-accent-strong">Invoice</Link>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="payment-heading" className="mb-10 border-t border-line pt-8">
        <h2 id="payment-heading" className="mb-4 text-2xl">Payment methods</h2>
        <p className="text-sm">Cash on delivery is available on every order inside Pakistan.</p>
        <p className="mt-2 text-sm text-muted">
          Saving a card will be available once online card payments open. Card details are never stored on our own
          servers; they are kept securely by the payment provider.
        </p>
      </section>

      <section aria-labelledby="addresses-heading" className="border-t border-line pt-8">
        <h2 id="addresses-heading" className="mb-4 text-2xl">
          Saved addresses
        </h2>
        <AddressBook addresses={addresses} />
      </section>
    </>
  );
}
