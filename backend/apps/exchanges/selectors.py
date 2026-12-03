"""Read queries for exchange requests."""

import uuid
from datetime import timedelta

from django.conf import settings
from django.db.models import QuerySet

from apps.catalog.models import ProductVariant
from apps.inventory import selectors as inventory_selectors
from apps.orders import selectors as order_selectors
from apps.orders.enums import OrderStatus
from apps.orders.models import Order

from .enums import OPEN_STATUSES
from .models import ExchangeRequest


def find_order_for_customer(*, public_id: uuid.UUID, user, email: str) -> Order | None:
    """The order, but only if the asker is its owner: signed in as them, or typing their email."""
    order = order_selectors.get_order_by_public_id(public_id=public_id)
    if order is None:
        return None
    if user is not None and user.is_authenticated and order.user_id == user.pk:
        return order
    if email and order.email.lower() == email.strip().lower():
        return order
    return None


def list_for_order(*, order: Order) -> QuerySet[ExchangeRequest]:
    return ExchangeRequest.objects.filter(order=order).select_related(
        "order_item", "requested_variant"
    )


def list_for_admin(*, status: str = "") -> QuerySet[ExchangeRequest]:
    queryset = ExchangeRequest.objects.select_related("order", "order_item", "requested_variant")
    if status:
        queryset = queryset.filter(status=status)
    return queryset


def get_for_admin(*, exchange_id: int) -> ExchangeRequest | None:
    return list_for_admin().filter(pk=exchange_id).first()


def list_available_sizes(*, order_item) -> list[ProductVariant]:
    """Other sizes of the same product that are in stock right now."""
    if order_item.variant_id is None:
        return []
    siblings = list(
        ProductVariant.objects.filter(product_id=order_item.variant.product_id, is_active=True)
        .exclude(pk=order_item.variant_id)
        .order_by("id")
    )
    available = inventory_selectors.get_available_quantities(
        variant_ids=[variant.pk for variant in siblings]
    )
    return [variant for variant in siblings if available.get(variant.pk, 0) >= order_item.quantity]


def get_window_days() -> int:
    return settings.EXCHANGE_WINDOW_DAYS


def get_deadline(*, order: Order):
    """The last moment an exchange can be requested, or None until the order is delivered."""
    if order.status != OrderStatus.DELIVERED:
        return None
    delivered_at = order_selectors.get_delivered_at(order=order)
    return delivered_at + timedelta(days=get_window_days()) if delivered_at else None


def build_exchange_options(*, order: Order) -> dict:
    """What the order page needs to offer exchanges: which items, which sizes, until when."""
    deadline = get_deadline(order=order)
    open_item_ids = set(
        ExchangeRequest.objects.filter(order=order, status__in=OPEN_STATUSES).values_list(
            "order_item_id", flat=True
        )
    )
    items = []
    if deadline is not None:
        for item in order.items.select_related("variant", "variant__product"):
            items.append(
                {
                    "id": item.pk,
                    "product_name": item.product_name,
                    "size": item.size,
                    "has_open_request": item.pk in open_item_ids,
                    "available_sizes": [
                        variant.size for variant in list_available_sizes(order_item=item)
                    ],
                }
            )
    return {"window_days": get_window_days(), "deadline": deadline, "items": items}
