"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-browser";
import { formatPrice } from "@/lib/format-price";

type Suggestions = {
  products: { slug: string; name: string; code: string; cover_image: string | null; starting_price_minor: number | null }[];
  categories: { slug: string; name: string }[];
};

type Choice = { href: string; label: string; detail?: string; image?: string | null };

/** The search field on the search page: suggests pieces and collections as the shopper types. */
export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState(initial);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const latest = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const query = text.trim();
    if (query.length < 2) {
      latest.current += 1; // forget any answer still on its way
      return;
    }
    const ticket = ++latest.current;
    const timer = setTimeout(() => {
      apiGet<Suggestions>(`/products/suggest/?q=${encodeURIComponent(query)}`)
        .then((found) => {
          if (ticket !== latest.current) return; // a newer search has started
          if (document.activeElement !== inputRef.current) return; // the shopper already moved on
          setChoices([
            ...found.categories.map((category) => ({ href: `/collections/${category.slug}`, label: category.name, detail: "Collection" })),
            ...found.products.map((product) => ({
              href: `/products/${product.slug}`,
              label: product.name,
              detail: product.starting_price_minor === null ? product.code : `${product.code} · ${formatPrice(product.starting_price_minor)}`,
              image: product.cover_image,
            })),
          ]);
          setActive(-1);
          setOpen(true);
        })
        .catch(() => undefined); // suggestions are a nicety; the normal search still works
    }, 200);
    return () => clearTimeout(timer);
  }, [text]);

  const shown = open && text.trim().length >= 2 ? choices : [];

  function submit(event: FormEvent) {
    event.preventDefault();
    setOpen(false);
    latest.current += 1; // ignore suggestions still on their way
    const query = text.trim();
    if (active >= 0 && shown[active]) router.push(shown[active].href);
    else if (query) router.push(`/search?q=${encodeURIComponent(query)}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && shown.length) {
      event.preventDefault();
      setActive((index) => (index + 1) % shown.length);
    } else if (event.key === "ArrowUp" && shown.length) {
      event.preventDefault();
      setActive((index) => (index <= 0 ? shown.length - 1 : index - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <form action="/search" role="search" className="relative flex gap-2" onSubmit={submit}>
      <label htmlFor="search-input" className="sr-only">Search the shop</label>
      <input
        id="search-input"
        ref={inputRef}
        name="q"
        type="search"
        value={text}
        onChange={(event) => { setText(event.target.value); setOpen(true); }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search by name, code, fabric or category"
        autoFocus={!initial}
        autoComplete="off"
        maxLength={80}
        role="combobox"
        aria-expanded={shown.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="flex-1 border border-line bg-canvas px-4 py-3 text-base outline-none focus:border-ink"
      />
      <Button type="submit">Search</Button>
      {shown.length > 0 && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="absolute left-0 right-0 top-full z-20 mt-1 max-h-96 overflow-y-auto border border-line bg-canvas text-left shadow-lg">
          {shown.map((choice, index) => (
            <li key={choice.href} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
              <a
                href={choice.href}
                onMouseDown={(event) => { event.preventDefault(); router.push(choice.href); }}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm ${index === active ? "bg-surface" : "hover:bg-surface/60"}`}
              >
                {choice.image ? (
                  <span className="relative block h-12 w-9 shrink-0 bg-surface"><Image src={choice.image} alt="" fill sizes="36px" className="object-cover" /></span>
                ) : (
                  <span className="block h-12 w-9 shrink-0" aria-hidden="true" />
                )}
                <span className="min-w-0"><span className="block truncate">{choice.label}</span>{choice.detail && <span className="block text-xs text-muted">{choice.detail}</span>}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
