from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel

from ..enums import CouponKind


class Coupon(TimeStampedModel):
    """A discount code customers type in at the bag."""

    code = models.CharField(max_length=32, unique=True, help_text="Stored in capitals.")
    description = models.CharField(max_length=120, blank=True)
    kind = models.CharField(max_length=7, choices=CouponKind.choices)
    value = models.PositiveIntegerField(
        help_text="Percent (1 to 100), or the amount in paisa for a fixed discount."
    )
    min_subtotal_minor = models.PositiveIntegerField(
        default=0, help_text="The bag must be worth at least this much (in paisa)."
    )
    max_discount_minor = models.PositiveIntegerField(
        null=True, blank=True, help_text="Upper limit on a percent discount (in paisa)."
    )
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    usage_limit = models.PositiveIntegerField(
        null=True, blank=True, help_text="Total number of orders that may use it. Empty: no limit."
    )
    times_used = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=~Q(kind="percent") | Q(value__gte=1, value__lte=100),
                name="coupons_percent_between_1_and_100",
            ),
            models.CheckConstraint(
                condition=~Q(kind="fixed") | Q(value__gte=1),
                name="coupons_fixed_is_positive",
            ),
        ]

    def save(self, *args, **kwargs) -> None:
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.code


class CouponRedemption(models.Model):
    """One use of a coupon on an order: the audit trail, and the proof a use can be given back."""

    coupon = models.ForeignKey(Coupon, on_delete=models.PROTECT, related_name="redemptions")
    order = models.OneToOneField(
        "orders.Order", on_delete=models.CASCADE, related_name="coupon_redemption"
    )
    email = models.EmailField()
    discount_minor = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.coupon} on {self.order}"
