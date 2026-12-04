from django.db import models

from apps.core.models import TimeStampedModel


class Banner(TimeStampedModel):
    """A message the owner shows on the home page: the big opening banner or the offer strip."""

    class Placement(models.TextChoices):
        HERO = "hero", "Opening banner"
        PROMO = "promo", "Offer strip"

    placement = models.CharField(max_length=10, choices=Placement.choices, db_index=True)
    eyebrow = models.CharField(max_length=60, blank=True)
    heading = models.CharField(max_length=120)
    text = models.CharField(max_length=240, blank=True)
    button_label = models.CharField(max_length=40, blank=True)
    button_url = models.CharField(max_length=200, blank=True)
    image = models.ImageField(upload_to="banners/", blank=True)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["placement", "sort_order", "-id"]

    def __str__(self) -> str:
        return f"{self.get_placement_display()}: {self.heading}"
