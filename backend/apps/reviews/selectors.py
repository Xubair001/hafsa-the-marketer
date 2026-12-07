"""Read queries for reviews."""

from django.db.models import Avg, Count, QuerySet

from apps.catalog.models import Product
from apps.orders.enums import OrderStatus
from apps.orders.models import OrderItem

from .models import Review


def list_published_reviews(*, product: Product) -> QuerySet[Review]:
    return Review.objects.filter(product=product, is_published=True)


def rating_summary(*, product: Product) -> dict:
    """Average, count and how many reviews gave each star, over published reviews only."""
    published = list_published_reviews(product=product)
    totals = published.aggregate(average=Avg("rating"), count=Count("id"))
    by_stars = dict(published.values_list("rating").annotate(n=Count("id")))
    return {
        "average": round(totals["average"], 1) if totals["average"] else None,
        "count": totals["count"],
        "distribution": {str(stars): by_stars.get(stars, 0) for stars in range(5, 0, -1)},
    }


def has_received_product(*, user, product: Product) -> bool:
    """Only people whose order containing this product was delivered may review it."""
    from django.db.models import Q

    return OrderItem.objects.filter(
        Q(variant__product=product) | Q(product_code=product.code),
        order__user=user,
        order__status=OrderStatus.DELIVERED,
    ).exists()


def get_review_by_customer(*, user, product: Product) -> Review | None:
    return Review.objects.filter(user=user, product=product).first()


def list_reviews_for_staff(*, is_published: bool | None = None) -> QuerySet[Review]:
    queryset = Review.objects.select_related("product")
    if is_published is not None:
        queryset = queryset.filter(is_published=is_published)
    return queryset


def get_review(*, review_id: int) -> Review | None:
    return Review.objects.select_related("product").filter(pk=review_id).first()
