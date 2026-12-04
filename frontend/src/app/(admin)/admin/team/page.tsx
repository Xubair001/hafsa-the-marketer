import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminTeam } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { MemberActions } from "@/features/admin/team/MemberActions";
import { TeamMemberForm } from "@/features/admin/team/TeamMemberForm";
import { getCurrentUser } from "@/features/auth/api/get-session";

export const metadata: Metadata = { title: "Team" };

const CARD = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";
const ROLE_LABEL = { owner: "Owner", manager: "Manager", staff: "Staff" } as const;

export default function TeamPage() {
  return (
    <>
      <PageHeader title="Team" description="Who can sign in to this area, and what each role allows." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <TeamContent />
      </Suspense>
    </>
  );
}

async function TeamContent() {
  const [team, me] = await Promise.all([getAdminTeam(), getCurrentUser()]);
  return (
    <div className="space-y-8">
      <section className={CARD} aria-labelledby="roles-heading">
        <h2 id="roles-heading" className="mb-3 text-xl">What each role can do</h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div><dt className="font-medium">Owner</dt><dd className="text-muted">Everything: the team, the activity record, prices, products, orders.</dd></div>
          <div><dt className="font-medium">Manager</dt><dd className="text-muted">Products, prices, sales, categories, coupons, shipping, banners and pages, plus orders.</dd></div>
          <div><dt className="font-medium">Staff</dt><dd className="text-muted">Orders, exchanges, messages and stock. They can look at the catalogue but not change it.</dd></div>
        </dl>
      </section>

      <details className={CARD}>
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add a team member</summary>
        <div className="mt-5"><TeamMemberForm /></div>
      </details>

      <ul className="divide-y divide-line rounded-xl border border-line bg-canvas">
        {team.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
            <div>
              <p className="font-medium">{member.full_name || member.email}</p>
              <p className="text-xs text-muted">
                {member.email} &middot; {member.last_login ? `last seen ${formatDateTime(member.last_login)}` : "has not signed in yet"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <StatusBadge value={member.is_active ? "active" : "archived"} label={member.is_active ? ROLE_LABEL[member.staff_role] : `${ROLE_LABEL[member.staff_role]} (off)`} />
              <MemberActions member={member} isYou={member.email === me?.email} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
