import { FAQ_GROUPS } from "../faqs";

/** Questions and answers, grouped. Also published as structured data so search engines can show them. */
export function FaqList() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_GROUPS.flatMap((group) => group.items).map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <div className="space-y-10">
      {FAQ_GROUPS.map((group) => (
        <section key={group.title} aria-labelledby={`faq-${group.title}`}>
          <h2 id={`faq-${group.title}`} className="mb-4 text-2xl sm:text-3xl">{group.title}</h2>
          <div className="divide-y divide-line border-y border-line">
            {group.items.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium">
                  {item.question}
                  <span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pt-3 leading-relaxed text-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
