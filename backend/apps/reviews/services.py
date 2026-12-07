"""Write use cases for reviews."""

from django.db import IntegrityError, transaction

from apps.catalog.models import Product
from apps.core.revalidation import request_storefront_refresh

from . import selectors
from .exceptions import AlreadyReviewedError, PurchaseRequiredError
from .models import Review


def _display_name(user) -> str:
    """ "Ayesha Khan" becomes "Ayesha K." so the page never shows a full name or an email."""
    parts = (user.full_name or "").split()
    if not parts:
        return "Verified buyer"
    return parts[0] if len(parts) == 1 else f"{parts[0]} {parts[-1][0]}."


def create_review(*, user, product: Product, rating: int, body: str, title: str = "") -> Review:
    """Publish a review from someone who received this product. One review each."""
    if not selectors.has_received_product(user=user, product=product):
        raise PurchaseRequiredError(
            "Only customers whose order has been delivered can review this piece."
        )
    if selectors.get_review_by_customer(user=user, product=product):
        raise AlreadyReviewedError("You have already reviewed this piece.")
    try:
        with transaction.atomic():
            review = Review.objects.create(
                product=product,
                user=user,
                author_name=_display_name(user),
                rating=rating,
                title=title,
                body=body,
            )
    except IntegrityError as error:  # two clicks at once
        raise AlreadyReviewedError("You have already reviewed this piece.") from error
    request_storefront_refresh([f"reviews:{product.slug}"])
    return review


def set_visibility(*, review: Review, is_published: bool) -> Review:
    """Hide a review from the shop, or show it again."""
    review.is_published = is_published
    review.save(update_fields=["is_published", "updated_at"])
    request_storefront_refresh([f"reviews:{review.product.slug}"])
    return review
