import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminShippingRules } from "@/features/admin/api/admin-server";
import { ShippingRuleForm } from "@/features/admin/shipping/ShippingRuleForm";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Shipping" };

export default function ShippingPage() {
  return (
    <>
      <PageHeader title="Shipping" description="What delivery costs, by country. Customers see it in their bag and at checkout." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ShippingContent />
      </Suspense>
    </>
  );
}

async function ShippingContent() {
  const rules = await getAdminShippingRules();

  return (
    <div className="space-y-8">
      <details className="rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]">
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add a delivery price</summary>
        <div className="mt-5"><ViewOnlyForStaff><ShippingRuleForm /></ViewOnlyForStaff></div>
      </details>

      <p className="text-sm text-muted">A country&rsquo;s own price is used first. The rule for <strong>*</strong> covers every country without one. A country with no active rule ships free.</p>

      <ul className="divide-y divide-line border border-line">
        {rules.map((rule) => (
          <li key={rule.id} className="p-5">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">{rule.name}</span> <span className="text-muted">({rule.country_code})</span>
                </span>
                <span className="flex items-center gap-4 text-muted">
                  {rule.fee_minor === 0 ? "Free" : formatPrice(rule.fee_minor)}
                  {rule.free_over_minor !== null && rule.fee_minor > 0 && `, free from ${formatPrice(rule.free_over_minor)}`}
                  <StatusBadge value={rule.is_active ? "active" : "draft"} label={rule.is_active ? "Active" : "Off"} />
                  <span className="text-xs uppercase tracking-[0.15em] text-accent-strong">Edit</span>
                </span>
              </summary>
              <div className="mt-5 border-t border-line pt-5"><ViewOnlyForStaff><ShippingRuleForm rule={rule} /></ViewOnlyForStaff></div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
