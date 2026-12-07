import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminCoupons } from "@/features/admin/api/admin-server";
import { CouponForm } from "@/features/admin/coupons/CouponForm";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Coupons" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function CouponsPage({ searchParams }: PageProps<"/admin/coupons">) {
  return (
    <>
      <PageHeader title="Coupons" description="Discount codes customers can enter in their bag." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CouponsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CouponsContent({ searchParams }: Pick<PageProps<"/admin/coupons">, "searchParams">) {
  const page = Math.max(Number(first((await searchParams).page)) || 1, 1);
  const coupons = await getAdminCoupons({ page });

  return (
    <div className="space-y-8">
      <details className="rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]">
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add a coupon</summary>
        <div className="mt-5"><ViewOnlyForStaff><CouponForm /></ViewOnlyForStaff></div>
      </details>

      {coupons.results.length === 0 ? (
        <p className="py-10 text-center text-muted">No coupons yet.</p>
      ) : (
        <ul className="divide-y divide-line border border-line">
          {coupons.results.map((coupon) => (
            <li key={coupon.id} className="p-5">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="font-medium tracking-[0.08em]">{coupon.code}</span>{" "}
                    <span className="text-muted">
                      {coupon.kind === "percent" ? `${coupon.value}% off` : `${formatPrice(coupon.value)} off`}
                      {coupon.min_subtotal_minor > 0 && `, from ${formatPrice(coupon.min_subtotal_minor)}`}
                    </span>
                  </span>
                  <span className="flex items-center gap-4 text-muted">
                    {coupon.times_used}{coupon.usage_limit !== null && ` of ${coupon.usage_limit}`} used
                    <StatusBadge value={coupon.is_active ? "active" : "draft"} label={coupon.is_active ? "Active" : "Off"} />
                    <span className="text-xs uppercase tracking-[0.15em] text-accent-strong">Edit</span>
                  </span>
                </summary>
                <div className="mt-5 border-t border-line pt-5"><ViewOnlyForStaff><CouponForm coupon={coupon} /></ViewOnlyForStaff></div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/coupons" query={{}} page={page} hasNext={coupons.next !== null} />
    </div>
  );
}
