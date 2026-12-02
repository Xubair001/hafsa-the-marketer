from django.db import models


class MovementReason(models.TextChoices):
    RECEIVED = "received", "Stock received"
    SALE = "sale", "Sold"
    RETURN = "return", "Customer return"
    ADJUSTMENT = "adjustment", "Manual adjustment"
    DAMAGED = "damaged", "Damaged or lost"


class ReservationStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    COMMITTED = "committed", "Committed (sold)"
    RELEASED = "released", "Released"
