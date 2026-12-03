from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel

REST_OF_WORLD = "*"


class ShippingRule(TimeStampedModel):
    """What delivery costs for one country: a flat fee, optionally free above an order amount.

    The rule with country code "*" covers every country that has no rule of its own.
    """

    name = models.CharField(max_length=80)
    country_code = models.CharField(
        max_length=2,
        unique=True,
        help_text='Two-letter country code, or "*" for every country without its own rule.',
    )
    fee_minor = models.PositiveIntegerField(default=0, help_text="Delivery fee in paisa.")
    free_over_minor = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Orders with a subtotal at or above this amount ship free. Empty: never free.",
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["country_code"]
        constraints = [
            models.CheckConstraint(
                condition=Q(country_code="*") | Q(country_code__regex=r"^[A-Z]{2}$"),
                name="shipping_rule_country_code_format",
            )
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.country_code})"
