import Link from "next/link";
import type { ReactNode } from "react";

import { LogoutButton } from "@/features/auth/components/LogoutButton";

import { AdminNav } from "./AdminNav";

/** The staff frame: sidebar on desktop, top strip on phones. No shop header or footer. */
export function AdminShell({ children, email }: { children: ReactNode; email?: string }) {
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[14rem_1fr]">
      <aside className="border-b border-line bg-canvas p-4 lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-r lg:p-6">
        <Link href="/admin" className="mb-4 block lg:mb-8">
          <span className="block font-display text-2xl leading-none tracking-[0.08em]">Hafsa</span>
          <span className="block pt-1 text-[0.6rem] uppercase tracking-[0.3em] text-muted">Admin</span>
        </Link>
        <AdminNav />
        <div className="mt-4 hidden space-y-3 border-t border-line pt-4 text-sm lg:block">
          {email && <p className="truncate text-muted">{email}</p>}
          <Link href="/" className="block text-muted hover:text-ink">View shop</Link>
          <LogoutButton />
        </div>
      </aside>
      <div className="min-w-0 p-4 sm:p-8">{children}</div>
    </div>
  );
}
