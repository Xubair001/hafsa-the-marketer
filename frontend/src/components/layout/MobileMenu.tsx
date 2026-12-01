"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { CloseIcon, MenuIcon } from "@/components/ui/icons";
import type { CategoryNode } from "@/features/catalog/types";

type MobileMenuProps = { categories: CategoryNode[] };

/** Slide-in navigation drawer for phones. */
export function MobileMenu({ categories }: MobileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setIsOpen(true)} aria-label="Open menu" aria-expanded={isOpen}>
        <MenuIcon />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Main menu">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label="Close menu"
            onClick={() => setIsOpen(false)}
          />
          <nav className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col overflow-y-auto bg-canvas p-6">
            <div className="mb-8 flex items-center justify-between">
              <span className="font-display text-2xl">Menu</span>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Close menu">
                <CloseIcon />
              </button>
            </div>
            <ul className="space-y-1">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/collections/${category.slug}`}
                    onClick={() => setIsOpen(false)}
                    className="block border-b border-line py-3 text-sm uppercase tracking-[0.18em]"
                  >
                    {category.name}
                  </Link>
                  {category.children.length > 0 && (
                    <ul className="py-2 pl-4">
                      {category.children.map((child) => (
                        <li key={child.id}>
                          <Link
                            href={`/collections/${child.slug}`}
                            onClick={() => setIsOpen(false)}
                            className="block py-2 text-sm text-muted"
                          >
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
