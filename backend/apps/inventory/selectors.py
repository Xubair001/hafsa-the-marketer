"""Read queries for stock availability."""

from collections.abc import Iterable

from django.db.models import F, QuerySet, Sum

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
