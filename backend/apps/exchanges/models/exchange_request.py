from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel

from ..enums import OPEN_STATUSES, ExchangeReason, ExchangeStatus


class ExchangeRequest(TimeStampedModel):
    """A customer's request to swap one delivered item for another size of the same piece."""

    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, related_name="exchanges")
    order_item = models.ForeignKey(
        "orders.OrderItem", on_delete=models.CASCADE, related_name="exchanges"
    )
    requested_variant = models.ForeignKey(
        "catalog.ProductVariant", on_delete=models.PROTECT, related_name="+"
    )
    reason = models.CharField(max_length=10, choices=ExchangeReason.choices)
    note = models.CharField(max_length=500, blank=True)

    status = models.CharField(
        max_length=10,
        choices=ExchangeStatus.choices,
        default=ExchangeStatus.REQUESTED,
        db_index=True,
    )
    staff_note = models.CharField(max_length=500, blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["order_item"],
                condition=Q(status__in=OPEN_STATUSES),
                name="exchanges_one_open_request_per_item",
            )
        ]

    def __str__(self) -> str:
        return f"Exchange {self.pk} for {self.order}"
