import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser, getMyAddresses } from "@/features/auth/api/get-session";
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
  const addresses = await getMyAddresses();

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
