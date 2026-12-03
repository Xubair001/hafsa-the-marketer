"""Read queries for stock availability."""

from collections.abc import Iterable

from django.db.models import F, Max, Q, QuerySet, Sum
from django.db.models.functions import Coalesce

from apps.catalog.models import ProductVariant

from .models import Location, StockLevel


def get_default_location() -> Location | None:
    return Location.objects.filter(is_default=True, is_active=True).first()


def get_available_quantities(*, variant_ids: Iterable[int]) -> dict[int, int]:
    """Units available to buy per variant (on hand minus reserved), summed across locations."""
    rows = (
        StockLevel.objects.filter(variant_id__in=list(variant_ids), location__is_active=True)
        .values("variant_id")
        .annotate(available=Sum(F("quantity_on_hand") - F("quantity_reserved")))
    )
    return {row["variant_id"]: row["available"] for row in rows}


def list_low_stock_levels() -> QuerySet[StockLevel]:
    """Stock levels at or below their alert threshold, for the admin dashboard."""
    return StockLevel.objects.filter(
        quantity_on_hand__lte=F("low_stock_threshold") + F("quantity_reserved")
    ).select_related("variant", "variant__product", "location")


def get_stock_snapshots(*, variant_ids: Iterable[int]) -> dict[int, dict[str, int]]:
    """On-hand and reserved units per variant, summed across locations (for the admin)."""
    rows = (
        StockLevel.objects.filter(variant_id__in=list(variant_ids))
        .values("variant_id")
        .annotate(on_hand=Sum("quantity_on_hand"), reserved=Sum("quantity_reserved"))
    )
    return {
        row["variant_id"]: {"on_hand": row["on_hand"], "reserved": row["reserved"]} for row in rows
    }


def list_in_stock_variant_ids() -> QuerySet:
    """A subquery of variant ids that have at least one unit available to buy."""
    return (
        StockLevel.objects.filter(location__is_active=True)
        .values("variant_id")
        .annotate(available=Sum(F("quantity_on_hand") - F("quantity_reserved")))
        .filter(available__gt=0)
        .values("variant_id")
    )


def list_stock_overview(*, search: str = "", state: str = "") -> QuerySet[ProductVariant]:
    """Every sellable size with its stock, scarcest first. `state`: "low" or "out" narrows it."""
    active = Q(stock_levels__location__is_active=True)
    queryset = (
        ProductVariant.objects.filter(is_active=True, product__deleted_at__isnull=True)
        .select_related("product")
        .annotate(
            on_hand=Coalesce(Sum("stock_levels__quantity_on_hand", filter=active), 0),
            reserved=Coalesce(Sum("stock_levels__quantity_reserved", filter=active), 0),
            threshold=Coalesce(Max("stock_levels__low_stock_threshold", filter=active), 2),
        )
        .annotate(available=F("on_hand") - F("reserved"))
    )
    if search:
        queryset = queryset.filter(
            Q(product__name__icontains=search)
            | Q(product__code__icontains=search)
            | Q(sku__icontains=search)
        )
    if state == "out":
        queryset = queryset.filter(available__lte=0)
    elif state == "low":
        queryset = queryset.filter(available__gt=0, available__lte=F("threshold"))
    return queryset.order_by("available", "product__name", "id")
