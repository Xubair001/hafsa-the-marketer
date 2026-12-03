import type { ReactNode } from "react";

import { getDashboard } from "@/features/admin/api/admin-server";

import { AdminChrome } from "./AdminChrome";
import type { NavCounts } from "./AdminNav";

/** What is waiting for the owner, shown as small counts in the menu. Never blocks the page if it fails. */
async function loadCounts(): Promise<NavCounts> {
  try {
    const summary = await getDashboard();
    return {
      orders: summary.pending_orders,
      exchanges: summary.exchanges_waiting,
      restock: summary.restock_waiting,
      messages: summary.open_messages,
    };
  } catch {
    return {};
  }
}

export async function AdminShell({ children, email }: { children: ReactNode; email?: string }) {
  return (
    <AdminChrome email={email} counts={await loadCounts()}>
      {children}
    </AdminChrome>
  );
}
