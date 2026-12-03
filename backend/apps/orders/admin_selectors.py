"""Read queries for the orders admin."""

import re

from django.db.models import Count, Max, Prefetch, Q, QuerySet, Sum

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


def list_customers(*, search: str = "") -> QuerySet:
    """Everyone who has ordered (guests included), told apart by email, newest buyers first."""
    queryset = (
        Order.objects.order_by()
        .values("email")
        .annotate(
            name=Max("recipient_name"),
            phone_number=Max("phone_number"),
            orders=Count("id"),
            spent_minor=Sum("total_minor", filter=~Q(status__in=["cancelled", "returned"])),
            last_order_at=Max("created_at"),
            accounts=Count("user", distinct=True),
        )
    )
    if search:
        queryset = queryset.filter(
            Q(email__icontains=search)
            | Q(recipient_name__icontains=search)
            | Q(phone_number__icontains=search)
        )
    return queryset.order_by("-last_order_at")
