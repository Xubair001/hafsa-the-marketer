import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser } from "@/features/auth/api/get-session";

// The admin area must never appear in search results.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-96" />}>
      <StaffOnly>{children}</StaffOnly>
    </Suspense>
  );
}

/** Staff only. Everyone else is sent to sign in, then returned here. */
async function StaffOnly({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.is_staff) redirect("/account");
  return <AdminShell email={user.email} role={user.staff_role || "staff"}>{children}</AdminShell>;
}
