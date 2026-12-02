import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/ui/Container";
import { STORE_INFO } from "@/lib/store-info";

import { findContentPage } from "../pages";
import { ContactDetails } from "./ContactDetails";
import { ContactForm } from "./ContactForm";
import { ContentArticle } from "./ContentArticle";
import { FaqList } from "./FaqList";

/** The page title and description, for the route file's `metadata` export. */
export function contentMetadata(slug: string): Metadata {
  const page = findContentPage(slug);
  return page ? { title: page.title, description: page.description } : { title: "Page not found" };
}

/**
 * One information page (About, Shipping, FAQs, ...). Each has its own plain route file, so every
 * page is built once at build time: no runtime lookups, and any other address is a real 404.
 */
export function ContentPageView({ slug }: { slug: string }) {
  const page = findContentPage(slug);
  if (!page) notFound();

  const hasDetails = Object.values(STORE_INFO).some(Boolean);
  const isWide = page.kind === "contact" && hasDetails;
  return (
    <Container className={`py-12 ${isWide ? "max-w-5xl" : "max-w-3xl"}`}>
      <header className="mb-10 text-center">
        <h1 className="text-4xl sm:text-5xl">{page.title}</h1>
        <p className="mt-3 text-muted">{page.description}</p>
      </header>

      {page.kind === "faq" && <FaqList />}
      {page.kind === "contact" && (
        // With no business details configured the form is centred instead of leaving an empty column.
        <div className={hasDetails ? "grid gap-10 lg:grid-cols-[1.4fr_1fr]" : "mx-auto max-w-2xl"}>
          <ContactForm />
          <ContactDetails />
        </div>
      )}
      {!page.kind && <ContentArticle blocks={page.blocks} />}
    </Container>
  );
}
