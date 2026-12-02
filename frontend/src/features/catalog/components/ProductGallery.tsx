"use client";

import Image from "next/image";
import { useState } from "react";

import type { ProductImage } from "../types";

type ProductGalleryProps = { images: ProductImage[]; productName: string };

/** Large image with a thumbnail strip. Thumbnails are real buttons, so it works by keyboard. */
export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = images[selectedIndex];

  if (!selected) {
    return <div className="flex aspect-[3/4] items-center justify-center bg-surface text-muted">No photo yet</div>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[5rem_1fr]">
      <ul className="order-2 flex gap-3 lg:order-1 lg:flex-col" aria-label="Product photos">
        {images.map((image, index) => (
          <li key={image.id} className="w-16 shrink-0 lg:w-full">
            <button
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-label={`Show photo ${index + 1} of ${images.length}`}
              aria-current={index === selectedIndex}
              className={`relative block aspect-[3/4] w-full overflow-hidden border bg-surface ${
                index === selectedIndex ? "border-ink" : "border-line"
              }`}
            >
              <Image src={image.image} alt="" fill sizes="80px" className="object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <div className="relative order-1 aspect-[3/4] overflow-hidden bg-surface lg:order-2">
        <Image
          src={selected.image}
          alt={selected.alt_text || productName}
          fill
          priority
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="object-cover"
        />
      </div>
    </div>
  );
}
