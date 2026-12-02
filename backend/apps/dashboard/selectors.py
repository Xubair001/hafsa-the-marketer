"""Numbers for the admin dashboard. Read-only; nothing here changes data."""

from datetime import timedelta

from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.content import selectors as content_selectors
from apps.inventory import selectors as inventory_selectors
from apps.orders.enums import OrderStatus
from apps.orders.models import Order, OrderItem

# Cancelled and returned orders are not sales.
NOT_A_SALE = (OrderStatus.CANCELLED, OrderStatus.RETURNED)
SALES_WINDOW_DAYS = 7
TOP_PRODUCTS_WINDOW_DAYS = 30
LIST_SIZE = 5


def _sales_by_day(*, since_date) -> list[dict]:
    rows = (
        Order.objects.filter(created_at__date__gte=since_date)
        .exclude(status__in=NOT_A_SALE)
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(orders=Count("id"), revenue_minor=Sum("total_minor"))
    )
    by_day = {row["day"]: row for row in rows}
    today = timezone.localdate()
    series = []
    for offset in range(SALES_WINDOW_DAYS - 1, -1, -1):
        day = today - timedelta(days=offset)
        row = by_day.get(day)
        series.append(
            {
                "date": day.isoformat(),
                "orders": row["orders"] if row else 0,
                "revenue_minor": row["revenue_minor"] if row else 0,
            }
        )
    return series


def _top_products(*, since) -> list[dict]:
    return list(
        OrderItem.objects.filter(order__created_at__gte=since)
        .exclude(order__status__in=NOT_A_SALE)
        .values("product_code", "product_name")
        .annotate(units=Sum("quantity"), revenue_minor=Sum("line_total_minor"))
        .order_by("-units", "product_code")[:LIST_SIZE]
    )


def _low_stock() -> dict:
    levels = inventory_selectors.list_low_stock_levels()
    items = [
        {
            "variant_id": level.variant_id,
            "product_id": level.variant.product_id,
            "product_code": level.variant.product.code,
            "product_name": level.variant.product.name,
            "size": level.variant.size,
            "available": level.quantity_available,
        }
        for level in levels.order_by("quantity_on_hand")[:LIST_SIZE]
    ]
    return {"count": levels.count(), "items": items}


def get_dashboard_summary() -> dict:
    now = timezone.now()
    today = timezone.localdate()
    todays_orders = Order.objects.filter(created_at__date=today).exclude(status__in=NOT_A_SALE)
    totals = todays_orders.aggregate(orders=Count("id"), revenue_minor=Sum("total_minor"))
    recent = Order.objects.order_by("-created_at", "-id")[:LIST_SIZE]

    return {
        "currency": "PKR",
        "today": {
            "orders": totals["orders"] or 0,
            "revenue_minor": totals["revenue_minor"] or 0,
        },
        "pending_orders": Order.objects.filter(status=OrderStatus.PENDING).count(),
        "open_messages": content_selectors.count_open_messages(),
        "low_stock": _low_stock(),
        "sales_last_7_days": _sales_by_day(
            since_date=today - timedelta(days=SALES_WINDOW_DAYS - 1)
        ),
        "top_products_30_days": _top_products(since=now - timedelta(days=TOP_PRODUCTS_WINDOW_DAYS)),
        "recent_orders": [
            {
                "id": order.pk,
                "number": order.number,
                "recipient_name": order.recipient_name,
                "status": order.status,
                "status_label": order.get_status_display(),
                "total_minor": order.total_minor,
                "created_at": order.created_at,
            }
            for order in recent
        ],
    }
