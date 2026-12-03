import Link from "next/link";

import { BagIcon, HeartIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { Container } from "@/components/ui/Container";
import { WishlistCount } from "@/features/wishlist/components/WishlistCount";
import { CartCount } from "@/features/cart/components/CartCount";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { IS_PREVIEW, SITE_NAME } from "@/lib/config";

import { CategoryNav } from "./CategoryNav";
import { MobileMenu } from "./MobileMenu";

const ICON_LINK_CLASSES = "p-1 transition-colors hover:text-accent-strong";

export async function SiteHeader() {
  const categories = await getCategoryTree();

  return (
    <header className="print:hidden sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
      <Container>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-3 lg:py-5">
          <div className="flex items-center">
            <MobileMenu categories={categories} />
            {!IS_PREVIEW && (
              <Link href="/search" aria-label="Search" className={`${ICON_LINK_CLASSES} hidden lg:block`}>
                <SearchIcon />
              </Link>
            )}
          </div>

          <Link href="/" className="text-center" aria-label={`${SITE_NAME} home`}>
            <span className="block font-display text-2xl leading-none tracking-[0.08em] sm:text-3xl">Hafsa</span>
            <span className="block pt-1 text-[0.6rem] uppercase tracking-[0.35em] text-muted">The Marketer</span>
          </Link>

          <div className="flex items-center justify-end gap-3 sm:gap-4">
            {!IS_PREVIEW && (
              <>
            <Link href="/search" aria-label="Search" className={`${ICON_LINK_CLASSES} lg:hidden`}>
              <SearchIcon />
            </Link>
            <Link href="/account" aria-label="Account" className={`${ICON_LINK_CLASSES} hidden sm:block`}>
              <UserIcon />
            </Link>
            <Link href="/wishlist" aria-label="Wishlist" className={`${ICON_LINK_CLASSES} relative hidden sm:block`}>
              <HeartIcon />
              <WishlistCount />
            </Link>
            <Link href="/cart" aria-label="Shopping bag" className={`${ICON_LINK_CLASSES} relative`}>
              <BagIcon />
              <CartCount />
            </Link>
              </>
            )}
          </div>
        </div>
        <CategoryNav categories={categories} />
      </Container>
    </header>
  );
}
