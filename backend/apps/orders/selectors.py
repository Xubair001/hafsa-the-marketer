"""Read queries for orders."""

import uuid

from django.db.models import QuerySet

from .models import Order


def get_order_by_public_id(*, public_id: uuid.UUID) -> Order | None:
    return Order.objects.filter(public_id=public_id).prefetch_related("items").first()


def list_orders_for_user(*, user) -> QuerySet[Order]:
    return Order.objects.filter(user=user).prefetch_related("items")
