"""Numbers for the admin dashboard. Read-only; nothing here changes data."""

from datetime import timedelta

from django.db.models import Count, Min, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.content import selectors as content_selectors
from apps.exchanges import selectors as exchange_selectors
from apps.exchanges.enums import ExchangeStatus
from apps.inventory import selectors as inventory_selectors
from apps.notifications import selectors as notification_selectors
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


def _period_totals(*, start, end) -> dict:
    totals = (
        Order.objects.filter(created_at__gte=start, created_at__lt=end)
        .exclude(status__in=NOT_A_SALE)
        .aggregate(orders=Count("id"), revenue_minor=Sum("total_minor"))
    )
    return {"orders": totals["orders"] or 0, "revenue_minor": totals["revenue_minor"] or 0}


def _month_comparison(*, now) -> dict:
    """The last 30 days next to the 30 days before, so the owner can see the direction."""
    window = timedelta(days=TOP_PRODUCTS_WINDOW_DAYS)
    current = _period_totals(start=now - window, end=now + timedelta(seconds=1))
    previous = _period_totals(start=now - 2 * window, end=now - window)
    average = current["revenue_minor"] // current["orders"] if current["orders"] else 0
    return {
        "orders": current["orders"],
        "revenue_minor": current["revenue_minor"],
        "average_order_minor": average,
        "previous_orders": previous["orders"],
        "previous_revenue_minor": previous["revenue_minor"],
    }


def _customers(*, now) -> dict:
    """Everyone who ordered, guests included, told apart by email."""
    first_orders = Order.objects.values("email").annotate(first=Min("created_at"))
    return {
        "total": first_orders.count(),
        "new_last_7_days": first_orders.filter(first__gte=now - timedelta(days=7)).count(),
    }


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
        "exchanges_waiting": exchange_selectors.list_for_admin(
            status=ExchangeStatus.REQUESTED
        ).count(),
        "restock_waiting": notification_selectors.list_demand().count(),
        "last_30_days": _month_comparison(now=now),
        "customers": _customers(now=now),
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
