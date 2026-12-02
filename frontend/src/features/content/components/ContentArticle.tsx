import Link from "next/link";

import type { Block } from "../pages";
import { POLICY } from "../store-policy";

export function ContentArticle({ blocks, showUpdated = true }: { blocks: Block[]; showUpdated?: boolean }) {
  return (
    <div className="space-y-4 text-base leading-relaxed">
      {blocks.map((block, index) => {
        if (block.type === "heading") return <h2 key={index} className="pt-6 text-2xl sm:text-3xl">{block.text}</h2>;
        if (block.type === "list") {
          return (
            <ul key={index} className="list-disc space-y-2 pl-6 marker:text-accent">
              {block.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          );
        }
        return <p key={index}>{block.text}</p>;
      })}
      {showUpdated && (
        <p className="border-t border-line pt-6 text-sm text-muted">
          Last updated {POLICY.lastUpdated}. Questions? <Link href="/pages/contact-us" className="border-b border-accent text-ink">Contact us</Link>.
        </p>
      )}
    </div>
  );
}
