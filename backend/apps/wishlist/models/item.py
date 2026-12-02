from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel


class WishlistItem(TimeStampedModel):
    """A product a shopper saved for later. Belongs to a signed-in customer or a guest session."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    # NULL (not "") is how the "exactly one owner" rule knows this item belongs to a user.
    session_key = models.CharField(  # noqa: DJ001
        max_length=40, null=True, blank=True, db_index=True
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.CASCADE, related_name="wishlist_items"
    )

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=(Q(user__isnull=False) & Q(session_key__isnull=True))
                | (Q(user__isnull=True) & Q(session_key__isnull=False)),
                name="wishlist_item_has_exactly_one_owner",
            ),
            models.UniqueConstraint(
                fields=["user", "product"],
                condition=Q(user__isnull=False),
                name="wishlist_item_unique_per_user",
            ),
            models.UniqueConstraint(
                fields=["session_key", "product"],
                condition=Q(session_key__isnull=False),
                name="wishlist_item_unique_per_session",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.user or self.session_key}: {self.product}"
