import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/ui/Container";
import { ContactDetails } from "@/features/content/components/ContactDetails";
import { ContactForm } from "@/features/content/components/ContactForm";
import { ContentArticle } from "@/features/content/components/ContentArticle";
import { FaqList } from "@/features/content/components/FaqList";
import { CONTENT_PAGES, findContentPage } from "@/features/content/pages";
import { STORE_INFO } from "@/lib/store-info";

export function generateStaticParams() {
  return CONTENT_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = findContentPage(slug);
  return page ? { title: page.title, description: page.description } : { title: "Page not found" };
}

export default async function ContentPageRoute({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;
  const page = findContentPage(slug);
  if (!page) notFound();

  const isContact = page.kind === "contact";
  const hasDetails = Object.values(STORE_INFO).some(Boolean);
  return (
    <Container className={`py-12 ${isContact && hasDetails ? "max-w-5xl" : "max-w-3xl"}`}>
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
