"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";

import {
  BellIcon,
  BoxesIcon,
  FileTextIcon,
  HistoryIcon,
  LinkIcon,
  ImageIcon,
  StarIcon,
  ShieldIcon,
  UploadIcon,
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
  /** Hidden from people whose role is below this. */
  minRole?: Role;
};

export type Role = "owner" | "manager" | "staff";
const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };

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
      { href: "/admin/import", label: "Import from a file", icon: UploadIcon, minRole: "manager" },
      { href: "/admin/categories", label: "Categories", icon: FolderIcon },
      { href: "/admin/inventory", label: "Inventory", icon: BoxesIcon },
      { href: "/admin/restock", label: "Restock", icon: BellIcon, badge: "restock" },
    ],
  },
  {
    title: "Store",
    items: [
      { href: "/admin/banners", label: "Home banners", icon: ImageIcon, minRole: "manager" },
      { href: "/admin/pages", label: "Pages", icon: FileTextIcon, minRole: "manager" },
      { href: "/admin/redirects", label: "Redirects", icon: LinkIcon, minRole: "manager" },
      { href: "/admin/coupons", label: "Coupons", icon: TicketIcon, minRole: "manager" },
      { href: "/admin/shipping", label: "Shipping", icon: TruckIcon, minRole: "manager" },
      { href: "/admin/messages", label: "Messages", icon: MailIcon, badge: "messages" },
      { href: "/admin/reviews", label: "Reviews", icon: StarIcon },
    ],
  },
  {
    title: "Business",
    items: [
      { href: "/admin/team", label: "Team", icon: ShieldIcon, minRole: "owner" },
      { href: "/admin/activity", label: "Activity", icon: HistoryIcon, minRole: "owner" },
    ],
  },
];

/** The sidebar menu: grouped, with an icon per page and a count where something is waiting. */
export function AdminNav({ counts, role, onNavigate }: { counts: NavCounts; role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="space-y-6">
      {GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => RANK[role] >= RANK[item.minRole ?? "staff"]) }))
        .filter((group) => group.items.length > 0)
        .map((group) => (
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
