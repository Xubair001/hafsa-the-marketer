"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";

import {
  BellIcon,
  BoxesIcon,
  FolderIcon,
  HomeIcon,
  MailIcon,
  ReceiptIcon,
  ShirtIcon,
  SwapIcon,
  TicketIcon,
  TruckIcon,
  UsersIcon,
} from "./admin-icons";

export type NavCounts = Partial<Record<"orders" | "exchanges" | "restock" | "messages", number>>;

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  exact?: boolean;
  badge?: keyof NavCounts;
};

const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: HomeIcon, exact: true }] },
  {
    title: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ReceiptIcon, badge: "orders" },
      { href: "/admin/exchanges", label: "Exchanges", icon: SwapIcon, badge: "exchanges" },
      { href: "/admin/customers", label: "Customers", icon: UsersIcon },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: ShirtIcon },
      { href: "/admin/categories", label: "Categories", icon: FolderIcon },
      { href: "/admin/inventory", label: "Inventory", icon: BoxesIcon },
      { href: "/admin/restock", label: "Restock", icon: BellIcon, badge: "restock" },
    ],
  },
  {
    title: "Store",
    items: [
      { href: "/admin/coupons", label: "Coupons", icon: TicketIcon },
      { href: "/admin/shipping", label: "Shipping", icon: TruckIcon },
      { href: "/admin/messages", label: "Messages", icon: MailIcon, badge: "messages" },
    ],
  },
];

/** The sidebar menu: grouped, with an icon per page and a count where something is waiting. */
export function AdminNav({ counts, onNavigate }: { counts: NavCounts; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="space-y-6">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-3 text-[0.65rem] font-medium uppercase tracking-[0.2em] text-muted">{group.title}</p>
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: ItemIcon, exact, badge }) => {
              const isActive = exact ? pathname === href : pathname.startsWith(href);
              const count = badge ? counts[badge] : undefined;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
                      isActive ? "bg-ink text-canvas" : "text-ink/80 hover:bg-ink/5 hover:text-ink"
                    }`}
                  >
                    <ItemIcon />
                    <span className="flex-1">{label}</span>
                    {count ? (
                      <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-medium ${isActive ? "bg-canvas/20 text-canvas" : "bg-accent/20 text-accent-strong"}`}>
                        {count}
                        <span className="sr-only"> waiting</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
