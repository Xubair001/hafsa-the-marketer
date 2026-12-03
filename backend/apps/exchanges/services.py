"""Exchange use cases: a customer asks, staff decide, completing swaps the stock."""

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.inventory import selectors as inventory_selectors
from apps.inventory import services as inventory_services
from apps.inventory.enums import MovementReason
from apps.inventory.exceptions import InsufficientStockError
from apps.orders.enums import OrderStatus
from apps.orders.models import Order

from .enums import OPEN_STATUSES, ExchangeStatus
from .exceptions import (
    ExchangeNotEligibleError,
    ExchangeSizeUnavailableError,
    InvalidExchangeChangeError,
)
from .models import ExchangeRequest
from .selectors import get_deadline, get_window_days, list_available_sizes
from .tasks import send_exchange_received_email, send_exchange_resolved_email

# Which decision may follow which state. Anything else is refused.
ALLOWED_TRANSITIONS: dict[str, tuple[str, ...]] = {
    ExchangeStatus.REQUESTED: (ExchangeStatus.APPROVED, ExchangeStatus.REJECTED),
    ExchangeStatus.APPROVED: (ExchangeStatus.COMPLETED, ExchangeStatus.REJECTED),
    ExchangeStatus.REJECTED: (),
    ExchangeStatus.COMPLETED: (),
}


def ensure_order_open_for_exchange(*, order: Order) -> None:
    if order.status != OrderStatus.DELIVERED:
        raise ExchangeNotEligibleError("Exchanges can be requested once your order is delivered.")
    deadline = get_deadline(order=order)
    if deadline is None or timezone.now() > deadline:
        raise ExchangeNotEligibleError(
            f"The {get_window_days()}-day exchange window for this order has closed."
        )


@transaction.atomic
def request_exchange(
    *, order: Order, order_item_id: int, requested_size: str, reason: str, note: str = ""
) -> ExchangeRequest:
    """Ask to swap one delivered item for another size of the same piece."""
    ensure_order_open_for_exchange(order=order)
    item = (
        order.items.select_related("variant", "variant__product").filter(pk=order_item_id).first()
    )
    if item is None or item.variant_id is None:
        raise ExchangeNotEligibleError("That item cannot be exchanged.")
    target = next(
        (
            variant
            for variant in list_available_sizes(order_item=item)
            if variant.size == requested_size
        ),
        None,
    )
    if target is None:
        raise ExchangeSizeUnavailableError(
            "That size is not available right now. Please choose another size."
        )
    try:
        with transaction.atomic():
            exchange = ExchangeRequest.objects.create(
                order=order,
                order_item=item,
                requested_variant=target,
                reason=reason,
                note=note,
            )
    except IntegrityError as error:
        raise ExchangeNotEligibleError(
            "An exchange for this item is already in progress."
        ) from error
    transaction.on_commit(lambda: send_exchange_received_email.delay(exchange.pk))
    return exchange


def get_allowed_next_statuses(exchange: ExchangeRequest) -> tuple[str, ...]:
    return ALLOWED_TRANSITIONS.get(exchange.status, ())


def _swap_stock(*, exchange: ExchangeRequest, actor) -> None:
    """The returned piece goes back on the shelf and the new size leaves it."""
    location = inventory_selectors.get_default_location()
    if location is None:
        raise InvalidExchangeChangeError("There is no active stock location to swap stock in.")
    item = exchange.order_item
    reference = f"{exchange.order.number}-EX{exchange.pk}"
    try:
        inventory_services.remove_stock(
            variant_id=exchange.requested_variant_id,
            location=location,
            quantity=item.quantity,
            reason=MovementReason.SALE,
            reference=reference,
            actor=actor,
        )
    except InsufficientStockError as error:
        raise InvalidExchangeChangeError(
            "The requested size is no longer in stock, so this exchange cannot be completed."
        ) from error
    if item.variant_id is not None:
        inventory_services.receive_stock(
            variant_id=item.variant_id,
            location=location,
            quantity=item.quantity,
            reason=MovementReason.RETURN,
            reference=reference,
            actor=actor,
        )


@transaction.atomic
def resolve_exchange(
    *, exchange: ExchangeRequest, new_status: str, actor, staff_note: str = ""
) -> ExchangeRequest:
    """Staff approve, decline or complete a request. Completing swaps the stock."""
    exchange = (
        ExchangeRequest.objects.select_for_update()
        .select_related("order", "order_item", "requested_variant")
        .get(pk=exchange.pk)
    )
    if new_status not in get_allowed_next_statuses(exchange):
        raise InvalidExchangeChangeError(
            f"A {exchange.get_status_display().lower()} exchange cannot be changed "
            f"to {ExchangeStatus(new_status).label.lower()}."
        )
    if new_status == ExchangeStatus.COMPLETED:
        _swap_stock(exchange=exchange, actor=actor)
    exchange.status = new_status
    exchange.staff_note = staff_note
    exchange.resolved_by = actor
    exchange.resolved_at = timezone.now()
    exchange.save(
        update_fields=["status", "staff_note", "resolved_by", "resolved_at", "updated_at"]
    )
    if new_status in (ExchangeStatus.APPROVED, ExchangeStatus.REJECTED):
        transaction.on_commit(lambda: send_exchange_resolved_email.delay(exchange.pk))
    return exchange


def has_open_request(*, exchange: ExchangeRequest) -> bool:
    return exchange.status in OPEN_STATUSES
