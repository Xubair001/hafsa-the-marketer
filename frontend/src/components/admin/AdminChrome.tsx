"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { ButtonLink, IconButton } from "@/components/ui/Button";
import { CloseIcon, MenuIcon, SearchIcon } from "@/components/ui/icons";
import { LogoutButton } from "@/features/auth/components/LogoutButton";

import { AdminNav, type NavCounts, type Role } from "./AdminNav";
import { ExternalIcon } from "./admin-icons";
import { AdminRoleProvider, ManagerOnly } from "./RoleGate";

type AdminChromeProps = { email?: string; role: Role; counts: NavCounts; children: ReactNode };

/** The staff frame: sidebar on desktop, a slide-in menu on phones, and a slim top bar with search. */
export function AdminChrome({ email, role, counts, children }: AdminChromeProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Escape closes the phone menu (choosing a page closes it too, through the menu links).
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/admin" className="mb-8 block px-3 pt-1">
        <span className="block font-display text-2xl leading-none tracking-[0.08em]">Hafsa</span>
        <span className="block pt-1 text-[0.6rem] uppercase tracking-[0.3em] text-muted">Admin</span>
      </Link>
      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        <AdminNav counts={counts} role={role} onNavigate={() => setIsOpen(false)} />
      </div>
      <div className="space-y-3 border-t border-line px-3 pt-4 text-sm">
        {email && <p className="truncate text-muted" title={email}>{email}</p>}
        <LogoutButton />
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-surface/40 lg:grid lg:grid-cols-[15rem_1fr] print:block print:bg-canvas">
      <aside className="hidden border-r border-line bg-canvas p-4 lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden!">{sidebar}</aside>

      {isOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/40" onClick={() => setIsOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-canvas p-4 shadow-lift">
            <div className="absolute right-2 top-2">
              <IconButton aria-label="Close menu" onClick={() => setIsOpen(false)}><CloseIcon /></IconButton>
            </div>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center print:hidden gap-3 border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur sm:px-8">
          <span className="lg:hidden">
            <IconButton aria-label="Open menu" aria-expanded={isOpen} onClick={() => setIsOpen(true)}><MenuIcon /></IconButton>
          </span>
          <form action="/admin/orders" role="search" className="relative min-w-0 flex-1 sm:max-w-md">
            <label htmlFor="admin-search" className="sr-only">Quick find an order</label>
            <SearchIcon width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="admin-search"
              name="q"
              placeholder="Find an order: number, name, phone, email"
              className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-sm outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20"
            />
          </form>
          <div className="ml-auto flex items-center gap-2">
            <ManagerOnly><ButtonLink href="/admin/products/new" size="sm" className="hidden sm:inline-flex">+ Add product</ButtonLink></ManagerOnly>
            <Link href="/" className="hidden items-center gap-1.5 text-sm text-muted hover:text-ink sm:inline-flex">
              View shop <ExternalIcon width={14} height={14} />
            </Link>
          </div>
        </header>
        <div className="p-4 sm:p-8"><AdminRoleProvider value={role}>{children}</AdminRoleProvider></div>
      </div>
    </div>
  );
}
