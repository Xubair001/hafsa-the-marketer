"""Restock alert use cases."""

from django.db import IntegrityError, transaction
from django.utils import timezone

from . import emails, selectors
from .exceptions import AlreadyInStockError, VariantNotFoundError
from .models import StockAlert


@transaction.atomic
def subscribe(*, variant_id: int, email: str) -> StockAlert:
    """Remember that this email wants the size back. Asking twice keeps one alert."""
    variant = selectors.get_subscribable_variant(variant_id=variant_id)
    if variant is None:
        raise VariantNotFoundError("We could not find that size.")
    if selectors.is_variant_in_stock(variant_id=variant.pk):
        raise AlreadyInStockError("This size is available now. You can add it to your bag.")
    email = email.strip().lower()
    existing = selectors.list_waiting_alerts(variant_id=variant.pk).filter(email=email).first()
    if existing:
        return existing
    try:
        with transaction.atomic():
            return StockAlert.objects.create(variant=variant, email=email)
    except IntegrityError:  # a double click raced us: the other request already saved it
        return selectors.list_waiting_alerts(variant_id=variant.pk).get(email=email)


def notify_back_in_stock(*, variant_id: int) -> int:
    """Email everyone waiting for this size, if it is in stock. Returns how many were told."""
    if not selectors.is_variant_in_stock(variant_id=variant_id):
        return 0
    notified = 0
    for alert in selectors.list_waiting_alerts(variant_id=variant_id).select_related(
        "variant", "variant__product"
    ):
        emails.send_back_in_stock(email=alert.email, variant=alert.variant)
        alert.notified_at = timezone.now()
        alert.save(update_fields=["notified_at", "updated_at"])
        notified += 1
    return notified
