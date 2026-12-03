"""Read queries for restock alerts."""

from django.db.models import Count, Q, QuerySet

from apps.catalog.models import ProductVariant
from apps.inventory import selectors as inventory_selectors

from .models import StockAlert


def get_subscribable_variant(*, variant_id: int) -> ProductVariant | None:
    return (
        ProductVariant.objects.select_related("product")
        .filter(pk=variant_id, is_active=True, product__status="active", product__deleted_at=None)
        .first()
    )


def is_variant_in_stock(*, variant_id: int) -> bool:
    return (
        inventory_selectors.get_available_quantities(variant_ids=[variant_id]).get(variant_id, 0)
        > 0
    )


def list_waiting_alerts(*, variant_id: int) -> QuerySet[StockAlert]:
    return StockAlert.objects.filter(variant_id=variant_id, notified_at__isnull=True)


def list_demand() -> QuerySet[ProductVariant]:
    """Sizes people are waiting for, most wanted first (for restocking decisions)."""
    return (
        ProductVariant.objects.select_related("product")
        .annotate(waiting=Count("stock_alerts", filter=Q(stock_alerts__notified_at__isnull=True)))
        .filter(waiting__gt=0)
        .order_by("-waiting", "product__name", "id")
    )
