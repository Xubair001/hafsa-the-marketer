"""Stock use cases. Every change to stock happens here, inside a transaction, under a row lock."""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.catalog import selectors as catalog_selectors
from apps.core.revalidation import request_storefront_refresh
from apps.notifications.tasks import send_back_in_stock_alerts

from .enums import MovementReason, ReservationStatus
from .exceptions import (
    InsufficientStockError,
    ReservationNotActiveError,
    ReservationNotFoundError,
)
from .models import Location, StockLevel, StockMovement, StockReservation

User = get_user_model()

RESERVATION_TTL_MINUTES = 15


def _refresh_product_page(*, variant_id: int) -> None:
    """Stock changed: have the website drop its cached copy of this product's page."""
    slug = catalog_selectors.get_product_slug_for_variant(variant_id=variant_id)
    if slug:
        request_storefront_refresh([f"product:{slug}"])


def _get_or_create_locked_level(*, variant_id: int, location: Location) -> StockLevel:
    StockLevel.objects.get_or_create(variant_id=variant_id, location=location)
    return StockLevel.objects.select_for_update().get(variant_id=variant_id, location=location)


@transaction.atomic
def receive_stock(
    *,
    variant_id: int,
    location: Location,
    quantity: int,
    reason: str = MovementReason.RECEIVED,
    reference: str = "",
    actor: User | None = None,
) -> StockLevel:
    """Add units to a location (new stock, a customer return)."""
    if quantity <= 0:
        raise ValueError("quantity must be positive.")
    level = _get_or_create_locked_level(variant_id=variant_id, location=location)
    level.quantity_on_hand = F("quantity_on_hand") + quantity
    level.save(update_fields=["quantity_on_hand", "updated_at"])
    StockMovement.objects.create(
        variant_id=variant_id,
        location=location,
        quantity_change=quantity,
        reason=reason,
        reference=reference,
        created_by=actor,
    )
    level.refresh_from_db()
    _refresh_product_page(variant_id=variant_id)
    # Shoppers waiting for this size are emailed once the new stock is safely saved.
    transaction.on_commit(lambda: send_back_in_stock_alerts.delay(variant_id))
    return level


@transaction.atomic
def remove_stock(
    *,
    variant_id: int,
    location: Location,
    quantity: int,
    reason: str = MovementReason.DAMAGED,
    reference: str = "",
    actor: User | None = None,
) -> StockLevel:
    """Remove units that are not reserved (damaged, lost, manual correction)."""
    if quantity <= 0:
        raise ValueError("quantity must be positive.")
    level = _get_or_create_locked_level(variant_id=variant_id, location=location)
    if level.quantity_available < quantity:
        raise InsufficientStockError("Not enough unreserved stock to remove.")
    level.quantity_on_hand = F("quantity_on_hand") - quantity
    level.save(update_fields=["quantity_on_hand", "updated_at"])
    StockMovement.objects.create(
        variant_id=variant_id,
        location=location,
        quantity_change=-quantity,
        reason=reason,
        reference=reference,
        created_by=actor,
    )
    level.refresh_from_db()
    _refresh_product_page(variant_id=variant_id)
    return level


@transaction.atomic
def reserve_stock(
    *,
    variant_id: int,
    quantity: int,
    reference: str,
    ttl_minutes: int = RESERVATION_TTL_MINUTES,
) -> StockReservation:
    """Hold units for a shopper. Raises InsufficientStockError if no location can supply them all.

    Rows are locked in id order so concurrent buyers queue up instead of deadlocking.
    """
    if quantity <= 0:
        raise ValueError("quantity must be positive.")
    levels = (
        StockLevel.objects.select_for_update()
        .filter(variant_id=variant_id, location__is_active=True)
        .select_related("location")
        .order_by("id")
    )
    chosen = next((level for level in levels if level.quantity_available >= quantity), None)
    if chosen is None:
        raise InsufficientStockError("Not enough stock available.")
    chosen.quantity_reserved = F("quantity_reserved") + quantity
    chosen.save(update_fields=["quantity_reserved", "updated_at"])
    _refresh_product_page(variant_id=variant_id)
    return StockReservation.objects.create(
        variant_id=variant_id,
        location=chosen.location,
        quantity=quantity,
        reference=reference,
        expires_at=timezone.now() + timedelta(minutes=ttl_minutes),
    )


def _get_locked_active_reservation(*, reservation_id: int) -> StockReservation:
    try:
        reservation = StockReservation.objects.select_for_update().get(pk=reservation_id)
    except StockReservation.DoesNotExist as error:
        raise ReservationNotFoundError("Reservation not found.") from error
    if reservation.status != ReservationStatus.ACTIVE:
        raise ReservationNotActiveError("This reservation is no longer active.")
    return reservation


@transaction.atomic
def release_reservation(*, reservation_id: int) -> StockReservation:
    """Give held units back (cart abandoned, payment failed)."""
    reservation = _get_locked_active_reservation(reservation_id=reservation_id)
    level = _get_or_create_locked_level(
        variant_id=reservation.variant_id, location=reservation.location
    )
    level.quantity_reserved = F("quantity_reserved") - reservation.quantity
    level.save(update_fields=["quantity_reserved", "updated_at"])
    reservation.status = ReservationStatus.RELEASED
    reservation.save(update_fields=["status", "updated_at"])
    _refresh_product_page(variant_id=reservation.variant_id)
    return reservation


@transaction.atomic
def commit_reservation(*, reservation_id: int, reference: str = "") -> StockReservation:
    """Turn held units into a sale: they leave on-hand stock and the movement is logged."""
    reservation = _get_locked_active_reservation(reservation_id=reservation_id)
    level = _get_or_create_locked_level(
        variant_id=reservation.variant_id, location=reservation.location
    )
    level.quantity_reserved = F("quantity_reserved") - reservation.quantity
    level.quantity_on_hand = F("quantity_on_hand") - reservation.quantity
    level.save(update_fields=["quantity_reserved", "quantity_on_hand", "updated_at"])
    StockMovement.objects.create(
        variant_id=reservation.variant_id,
        location=reservation.location,
        quantity_change=-reservation.quantity,
        reason=MovementReason.SALE,
        reference=reference or reservation.reference,
    )
    reservation.status = ReservationStatus.COMMITTED
    reservation.save(update_fields=["status", "updated_at"])
    _refresh_product_page(variant_id=reservation.variant_id)
    return reservation


def release_expired_reservations() -> int:
    """Free every reservation past its expiry. Run on a schedule; returns how many were released."""
    expired_ids = list(
        StockReservation.objects.filter(
            status=ReservationStatus.ACTIVE, expires_at__lte=timezone.now()
        ).values_list("pk", flat=True)
    )
    released = 0
    for reservation_id in expired_ids:
        try:
            release_reservation(reservation_id=reservation_id)
            released += 1
        except ReservationNotActiveError:
            continue  # committed or released by someone else in the meantime
    return released


@transaction.atomic
def return_sold_stock(*, reference: str, actor: User | None = None) -> int:
    """Put back every unit sold under this reference (a cancelled or returned order).

    Safe to call twice: once a return is recorded for the reference, nothing more is added.
    Returns how many units went back on the shelf.
    """
    if StockMovement.objects.filter(reference=reference, reason=MovementReason.RETURN).exists():
        return 0
    returned = 0
    for sale in StockMovement.objects.filter(reference=reference, reason=MovementReason.SALE):
        quantity = -sale.quantity_change
        receive_stock(
            variant_id=sale.variant_id,
            location=sale.location,
            quantity=quantity,
            reason=MovementReason.RETURN,
            reference=reference,
            actor=actor,
        )
        returned += quantity
    return returned
