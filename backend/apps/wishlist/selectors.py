"""Read queries for wishlists."""

import uuid

from apps.catalog import selectors as catalog_selectors
from apps.catalog.models import Product

from .models import WishlistItem
from .owner import WishlistOwner


def list_product_ids(*, owner: WishlistOwner) -> list[uuid.UUID]:
    """Public ids of everything saved, newest first."""
    return list(
        WishlistItem.objects.filter(**owner.filter_kwargs()).values_list(
            "product__public_id", flat=True
        )
    )


def list_wishlist_products(*, owner: WishlistOwner) -> list[Product]:
    """Saved products that are still for sale, newest saved first."""
    saved_order = list_product_ids(owner=owner)
    products = {
        product.public_id: product
        for product in catalog_selectors.list_active_products().filter(public_id__in=saved_order)
    }
    return [products[public_id] for public_id in saved_order if public_id in products]
