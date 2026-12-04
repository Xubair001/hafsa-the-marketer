import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/PageHeader";
import { PhotoImport, ProductFileImport } from "@/features/admin/import/ImportPanels";

export const metadata: Metadata = { title: "Import from a file" };

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import from a file" description="Load many products at once from a spreadsheet, then add their photos in one go." />
      <div className="grid gap-8 xl:grid-cols-2">
        <ProductFileImport />
        <PhotoImport />
      </div>
    </>
  );
}
