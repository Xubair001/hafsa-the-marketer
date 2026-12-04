import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/ui/Container";
import { STORE_INFO } from "@/lib/store-info";

import { getPageOverride } from "../api/get-page-override";
import { parseBody } from "../parse-body";
import { findContentPage } from "../pages";
import { ContactDetails } from "./ContactDetails";
import { ContactForm } from "./ContactForm";
import { ContentArticle } from "./ContentArticle";
import { FaqList } from "./FaqList";

/** The page title and description, for the route file's `metadata` export. */
export async function contentMetadata(slug: string): Promise<Metadata> {
  const page = findContentPage(slug);
  if (!page) return { title: "Page not found" };
  const override = await getPageOverride(slug);
  return { title: override?.title ?? page.title, description: override?.description ?? page.description };
}

/**
 * One information page (About, Shipping, FAQs, ...). Each has its own plain route file, so any
 * other address is a real 404. The owner's edits are cached and refreshed when they save.
 */
export async function ContentPageView({ slug }: { slug: string }) {
  const builtIn = findContentPage(slug);
  if (!builtIn) notFound();
  // The owner may have rewritten the page; if so their wording replaces the built-in text.
  const override = builtIn.kind ? null : await getPageOverride(slug);
  const page = override
    ? { ...builtIn, title: override.title, description: override.description, blocks: parseBody(override.body) }
    : builtIn;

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
