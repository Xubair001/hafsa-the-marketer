import type { ReactNode } from "react";

import { STORE_INFO } from "@/lib/store-info";

type Row = { label: string; content: ReactNode };

/** The business's own contact details, shown only for the ones that have been configured. */
export function ContactDetails() {
  const rows: Row[] = [];
  if (STORE_INFO.email) {
    rows.push({ label: "Email", content: <a href={`mailto:${STORE_INFO.email}`} className="hover:text-accent-strong">{STORE_INFO.email}</a> });
  }
  if (STORE_INFO.phone) {
    rows.push({ label: "Phone", content: <a href={`tel:${STORE_INFO.phone.replace(/\s/g, "")}`} className="hover:text-accent-strong">{STORE_INFO.phone}</a> });
  }
  if (STORE_INFO.whatsapp) {
    rows.push({
      label: "WhatsApp",
      content: <a href={`https://wa.me/${STORE_INFO.whatsapp.replace(/\D/g, "")}`} className="hover:text-accent-strong" rel="noopener noreferrer" target="_blank">{STORE_INFO.whatsapp}</a>,
    });
  }
  if (STORE_INFO.hours) rows.push({ label: "Hours", content: STORE_INFO.hours });
  if (STORE_INFO.address) rows.push({ label: "Visit us", content: STORE_INFO.address });

  if (rows.length === 0) return null;
  return (
    <aside aria-label="Contact details" className="h-fit bg-surface p-6">
      <h2 className="mb-4 text-2xl">Reach us directly</h2>
      <dl className="space-y-4 text-sm">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs uppercase tracking-[0.18em] text-muted">{row.label}</dt>
            <dd className="mt-1">{row.content}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
