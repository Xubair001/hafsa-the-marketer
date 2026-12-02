"""Wishlist use cases."""

import uuid

from django.db import IntegrityError, transaction

from apps.catalog import selectors as catalog_selectors

from .exceptions import ProductNotAvailableError, WishlistFullError
from .models import WishlistItem
from .owner import WishlistOwner

MAX_ITEMS = 200


def add_product(*, owner: WishlistOwner, product_public_id: uuid.UUID) -> None:
    """Save a product. Saving the same product again is harmless."""
    product = catalog_selectors.get_active_product_by_public_id(public_id=product_public_id)
    if product is None:
        raise ProductNotAvailableError("That product is no longer available.")
    if WishlistItem.objects.filter(**owner.filter_kwargs()).count() >= MAX_ITEMS:
        raise WishlistFullError(f"Your wishlist can hold up to {MAX_ITEMS} items.")
    try:
        with transaction.atomic():
            WishlistItem.objects.get_or_create(product=product, **owner.filter_kwargs())
    except IntegrityError:
        pass  # two taps at once: the second one found it already saved


def remove_product(*, owner: WishlistOwner, product_public_id: uuid.UUID) -> None:
    WishlistItem.objects.filter(
        product__public_id=product_public_id, **owner.filter_kwargs()
    ).delete()


@transaction.atomic
def merge_guest_into_user(*, session_key: str, user) -> None:
    """On sign-in, move what a guest saved into the customer's wishlist (skipping duplicates)."""
    already_saved = set(WishlistItem.objects.filter(user=user).values_list("product_id", flat=True))
    for item in WishlistItem.objects.filter(session_key=session_key):
        if item.product_id in already_saved:
            item.delete()
        else:
            item.user = user
            item.session_key = None
            item.save(update_fields=["user", "session_key", "updated_at"])
