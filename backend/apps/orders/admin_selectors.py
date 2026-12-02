"""Read queries for the orders admin."""

import re

from django.db.models import Prefetch, Q, QuerySet

from .models import Order, OrderStatusChange

ORDER_NUMBER_PATTERN = re.compile(r"^HM-?0*(\d+)$", re.IGNORECASE)


def list_orders_for_admin(*, status: str = "", search: str = "") -> QuerySet[Order]:
    queryset = Order.objects.prefetch_related("items").order_by("-created_at", "-id")
    if status:
        queryset = queryset.filter(status=status)
    if search:
        number_match = ORDER_NUMBER_PATTERN.match(search.strip())
        condition = (
            Q(recipient_name__icontains=search)
            | Q(email__icontains=search)
            | Q(phone_number__icontains=search)
        )
        if number_match:
            condition |= Q(pk=int(number_match.group(1)))
        queryset = queryset.filter(condition)
    return queryset


def get_order_for_admin(*, order_id: int) -> Order | None:
    return (
        Order.objects.prefetch_related(
            "items",
            Prefetch(
                "status_changes",
                queryset=OrderStatusChange.objects.select_related("changed_by").order_by("id"),
            ),
        )
        .filter(pk=order_id)
        .first()
    )
