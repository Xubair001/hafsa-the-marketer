import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminBanners } from "@/features/admin/api/admin-server";
import { BannerForm } from "@/features/admin/banners/BannerForm";

export const metadata: Metadata = { title: "Home banners" };

const CARD = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";

export default function BannersPage() {
  return (
    <>
      <PageHeader title="Home banners" description="The opening banner and the offer strip on the home page. With none switched on, the standard wording shows." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <BannersContent />
      </Suspense>
    </>
  );
}

async function BannersContent() {
  const banners = await getAdminBanners();
  return (
    <div className="space-y-8">
      <details className={CARD}>
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add a banner</summary>
        <div className="mt-5"><ViewOnlyForStaff><BannerForm /></ViewOnlyForStaff></div>
      </details>

      {banners.length === 0 ? (
        <p className="py-10 text-center text-muted">No banners yet. The home page shows its standard wording.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-canvas">
          {banners.map((banner) => (
            <li key={banner.id} className="p-5">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="font-medium">{banner.heading}</span>{" "}
                    <span className="text-muted">{banner.placement === "hero" ? "Opening banner" : "Offer strip"}</span>
                  </span>
                  <span className="flex items-center gap-4">
                    <StatusBadge value={banner.is_active ? "active" : "draft"} label={banner.is_active ? "Showing" : "Off"} />
                    <span className="text-xs uppercase tracking-[0.15em] text-accent-strong">Edit</span>
                  </span>
                </summary>
                <div className="mt-5 border-t border-line pt-5"><ViewOnlyForStaff><BannerForm banner={banner} /></ViewOnlyForStaff></div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
