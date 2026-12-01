from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.core.models import TimeStampedModel

from ..enums import MovementReason, ReservationStatus


class Location(TimeStampedModel):
    """Somewhere stock is held: the online warehouse or a physical store."""

    name = models.CharField(max_length=100, unique=True)
    is_default = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                fields=["is_default"],
                condition=Q(is_default=True),
                name="inventory_location_single_default",
            )
        ]

    def __str__(self) -> str:
        return self.name


class StockLevel(TimeStampedModel):
    """How many units of a variant are held at a location, and how many are reserved."""

    variant = models.ForeignKey(
        "catalog.ProductVariant", on_delete=models.CASCADE, related_name="stock_levels"
    )
    location = models.ForeignKey(Location, on_delete=models.PROTECT, related_name="stock_levels")
    quantity_on_hand = models.PositiveIntegerField(default=0)
    quantity_reserved = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["variant", "location"], name="inventory_stocklevel_unique_per_location"
            ),
            models.CheckConstraint(
                condition=Q(quantity_reserved__lte=F("quantity_on_hand")),
                name="inventory_stocklevel_reserved_within_on_hand",
            ),
        ]

    @property
    def quantity_available(self) -> int:
        return self.quantity_on_hand - self.quantity_reserved

    def __str__(self) -> str:
        return f"{self.variant} @ {self.location}: {self.quantity_available} available"


class StockMovement(models.Model):
    """Append-only record of every change to on-hand stock. Never edited or deleted."""

    variant = models.ForeignKey(
        "catalog.ProductVariant", on_delete=models.PROTECT, related_name="stock_movements"
    )
    location = models.ForeignKey(Location, on_delete=models.PROTECT, related_name="movements")
    quantity_change = models.IntegerField(help_text="Positive adds stock, negative removes it.")
    reason = models.CharField(max_length=12, choices=MovementReason.choices)
    reference = models.CharField(max_length=100, blank=True, help_text="Order number, note, etc.")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=~Q(quantity_change=0), name="inventory_movement_nonzero_change"
            )
        ]

    def __str__(self) -> str:
        return f"{self.variant} {self.quantity_change:+d} ({self.reason})"


class StockReservation(TimeStampedModel):
    """Units held for a shopper during checkout. Expires if the order is not completed."""

    variant = models.ForeignKey(
        "catalog.ProductVariant", on_delete=models.CASCADE, related_name="reservations"
    )
    location = models.ForeignKey(Location, on_delete=models.PROTECT, related_name="reservations")
    quantity = models.PositiveIntegerField()
    reference = models.CharField(
        max_length=100, db_index=True, help_text="Cart or order identifier."
    )
    status = models.CharField(
        max_length=10, choices=ReservationStatus.choices, default=ReservationStatus.ACTIVE
    )
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gt=0), name="inventory_reservation_positive_quantity"
            )
        ]

    def __str__(self) -> str:
        return f"{self.quantity} x {self.variant} for {self.reference} ({self.status})"
