import { cacheLife } from "next/cache";
import Link from "next/link";

import { Container } from "@/components/ui/Container";
import { SITE_NAME } from "@/lib/config";

const HELP_LINKS = [
  { href: "/track-order", label: "Track your order" },
  { href: "/pages/contact-us", label: "Contact us" },
  { href: "/pages/shipping-policy", label: "Shipping" },
  { href: "/pages/exchange-policy", label: "Exchange policy" },
  { href: "/pages/faqs", label: "FAQs" },
];

const COMPANY_LINKS = [
  { href: "/pages/about", label: "About us" },
  { href: "/pages/terms", label: "Terms & conditions" },
  { href: "/pages/privacy", label: "Privacy policy" },
];

function FooterLinkList({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="mb-4 font-sans text-xs font-medium uppercase tracking-[0.2em]">{title}</h2>
      <ul className="space-y-2 text-sm text-muted">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="transition-colors hover:text-ink">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-surface print:hidden">
      <Container className="py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-2xl tracking-[0.08em]">Hafsa</p>
            <p className="text-[0.6rem] uppercase tracking-[0.35em] text-muted">The Marketer</p>
            <p className="mt-4 max-w-xs text-sm text-muted">
              Pakistani fashion, thoughtfully made. Unstitched, pret and luxury pret for every occasion.
            </p>
          </div>
          <FooterLinkList title="Help" links={HELP_LINKS} />
          <FooterLinkList title="Company" links={COMPANY_LINKS} />
          <div>
            <h2 className="mb-4 font-sans text-xs font-medium uppercase tracking-[0.2em]">We accept</h2>
            <p className="text-sm text-muted">Cash on delivery, cards, Easypaisa and JazzCash.</p>
            <p className="mt-2 text-sm text-muted">International orders welcome.</p>
          </div>
        </div>
        <p className="mt-12 border-t border-line pt-6 text-xs text-muted">
          &copy; <CopyrightYear /> {SITE_NAME}. All rights reserved.
        </p>
      </Container>
    </footer>
  );
}
