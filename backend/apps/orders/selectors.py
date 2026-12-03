"""Read queries for orders."""

import re
import uuid

from django.db.models import QuerySet

from .models import Order, OrderStatusChange


def get_order_by_public_id(*, public_id: uuid.UUID) -> Order | None:
    return (
        Order.objects.filter(public_id=public_id)
        .prefetch_related("items", "status_changes")
        .first()
    )


def list_orders_for_user(*, user) -> QuerySet[Order]:
    return Order.objects.filter(user=user).prefetch_related("items")


ORDER_NUMBER_PATTERN = re.compile(r"^\s*(?:HM)?-?\s*0*(\d+)\s*$", re.IGNORECASE)


def find_order_by_number_and_email(*, order_number: str, email: str) -> Order | None:
    """Look an order up the way a guest does: by the number on their email and their email address.

    Returns None for any mismatch, so the answer never reveals whether an order number exists.
    """
    match = ORDER_NUMBER_PATTERN.match(order_number)
    if not match:
        return None
    return (
        Order.objects.filter(pk=int(match.group(1)), email__iexact=email.strip())
        .prefetch_related("items", "status_changes")
        .first()
    )


def list_customer_timeline(*, order: Order) -> list[OrderStatusChange]:
    """The status moves a customer may see: real changes only, never staff notes."""
    return [
        change for change in order.status_changes.all() if change.from_status != change.to_status
    ]


def get_delivered_at(*, order: Order):
    """When the order was marked delivered, or None if it has not been."""
    return (
        OrderStatusChange.objects.filter(order=order, to_status="delivered")
        .order_by("-created_at")
        .values_list("created_at", flat=True)
        .first()
    )
