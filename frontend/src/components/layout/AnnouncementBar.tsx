import { IS_PREVIEW } from "@/lib/config";

/** Thin strip above the header for shipping and offer messages. Editable from admin in a later phase. */
export function AnnouncementBar() {
  if (IS_PREVIEW) {
    return (
      <div className="bg-accent-strong px-4 print:hidden py-2 text-center text-[0.7rem] uppercase tracking-[0.2em] text-canvas">
        Preview &middot; browse the collection. Bag, checkout and accounts open at launch
      </div>
    );
  }
  return (
    <div className="bg-ink px-4 print:hidden py-2 text-center text-[0.7rem] uppercase tracking-[0.2em] text-canvas">
      Free shipping across Pakistan &middot; Extra 10% off on card payments
    </div>
  );
}
