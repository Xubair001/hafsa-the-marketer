from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel


class StockAlert(TimeStampedModel):
    """A shopper asking to be emailed when a sold-out size is back. Sent once, then closed."""

    variant = models.ForeignKey(
        "catalog.ProductVariant", on_delete=models.CASCADE, related_name="stock_alerts"
    )
    email = models.EmailField()
    notified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["variant", "email"],
                condition=Q(notified_at__isnull=True),
                name="notifications_one_waiting_alert_per_email",
            )
        ]

    def __str__(self) -> str:
        return f"{self.email} waits for {self.variant}"
