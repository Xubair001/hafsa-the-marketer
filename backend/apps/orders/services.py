"""Order use cases. Placing an order is one all-or-nothing transaction."""

from dataclasses import dataclass

from django.db import transaction

from apps.cart import selectors as cart_selectors
from apps.cart import services as cart_services
from apps.cart.models import Cart
from apps.coupons import services as coupon_services
from apps.coupons.exceptions import CouponNotValidError
from apps.inventory import services as inventory_services
from apps.inventory.exceptions import InsufficientStockError

from .enums import OrderStatus, PaymentMethod, PaymentStatus
from .exceptions import (
    EmptyCartError,
    InvalidStatusChangeError,
    OrderNotEditableError,
    OrderStockError,
    PaymentMethodNotAllowedError,
    TrackingNotAllowedError,
)
from .models import Order, OrderItem, OrderStatusChange
from .pricing import DOMESTIC_COUNTRY_CODE
from .tasks import send_order_confirmation_email


@dataclass(frozen=True)
class CustomerDetails:
    email: str
    phone_number: str


@dataclass(frozen=True)
class DeliveryAddress:
    recipient_name: str
    line_1: str
    city: str
    line_2: str = ""
    state_or_province: str = ""
    postal_code: str = ""
    country_code: str = DOMESTIC_COUNTRY_CODE


def _ensure_payment_method_allowed(*, payment_method: str, address: DeliveryAddress) -> None:
    if payment_method == PaymentMethod.CASH_ON_DELIVERY and (
        address.country_code != DOMESTIC_COUNTRY_CODE
    ):
        raise PaymentMethodNotAllowedError(
            "Cash on delivery is only available for deliveries inside Pakistan."
        )
    if payment_method == PaymentMethod.CARD:
        raise PaymentMethodNotAllowedError("Card payments are not available yet.")


@transaction.atomic
def place_order(
    *,
    cart: Cart,
    user,
    customer: CustomerDetails,
    address: DeliveryAddress,
    payment_method: str,
    customer_note: str = "",
) -> Order:
    """Turn a bag into an order.

    Everything happens in one transaction: if any item is short of stock, nothing is kept,
    not even the stock already set aside for earlier lines. The bag row is locked first, so
    submitting twice at once creates one order, not two.
    """
    locked_cart = cart_services.get_locked_cart(cart_id=cart.pk)
    summary = cart_selectors.build_cart_summary(cart=locked_cart, country_code=address.country_code)
    if not summary.lines:
        raise EmptyCartError("Your bag is empty.")
    if summary.coupon_problem:
        # Never quietly charge full price when the customer expected a discount.
        raise CouponNotValidError(f"{summary.coupon_problem} Remove the code to continue.")
    _ensure_payment_method_allowed(payment_method=payment_method, address=address)
    order = Order.objects.create(
        user=user,
        email=customer.email.lower(),
        phone_number=customer.phone_number,
        payment_method=payment_method,
        recipient_name=address.recipient_name,
        line_1=address.line_1,
        line_2=address.line_2,
        city=address.city,
        state_or_province=address.state_or_province,
        postal_code=address.postal_code,
        country_code=address.country_code,
        currency=summary.currency,
        subtotal_minor=summary.subtotal_minor,
        shipping_minor=summary.shipping_minor,
        discount_minor=summary.discount_minor,
        coupon_code=summary.coupon_code,
        total_minor=summary.total_minor,
        customer_note=customer_note,
    )
    if locked_cart.coupon_id and summary.discount_minor:
        coupon_services.redeem(
            coupon=locked_cart.coupon,
            order=order,
            email=order.email,
            discount_minor=summary.discount_minor,
        )

    for line in summary.lines:
        variant = line.item.variant
        OrderItem.objects.create(
            order=order,
            variant=variant,
            product_name=variant.product.name,
            product_code=variant.product.code,
            sku=variant.sku,
            size=variant.size,
            unit_price_minor=line.unit_price_minor,
            quantity=line.item.quantity,
            line_total_minor=line.line_total_minor,
        )
        try:
            reservation = inventory_services.reserve_stock(
                variant_id=variant.pk, quantity=line.item.quantity, reference=order.number
            )
        except InsufficientStockError as error:
            raise OrderStockError(
                f"{variant.product.name} ({variant.size}) is no longer available "
                "in the quantity you chose. Please review your bag."
            ) from error
        if payment_method == PaymentMethod.CASH_ON_DELIVERY:
            # Cash on delivery is a firm order: the stock leaves the shelf right away.
            inventory_services.commit_reservation(reservation_id=reservation.pk)

    OrderStatusChange.objects.create(
        order=order, from_status="", to_status=OrderStatus.PENDING, note="Order placed"
    )
    cart_services.clear_cart(cart=locked_cart)
    transaction.on_commit(lambda: send_order_confirmation_email.delay(order.pk))
    return order


# Which status an order may move to next. Anything not listed here is refused.
ALLOWED_TRANSITIONS: dict[str, tuple[str, ...]] = {
    OrderStatus.PENDING: (OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
    OrderStatus.CONFIRMED: (OrderStatus.PACKED, OrderStatus.CANCELLED),
    OrderStatus.PACKED: (OrderStatus.SHIPPED, OrderStatus.CANCELLED),
    OrderStatus.SHIPPED: (OrderStatus.DELIVERED, OrderStatus.RETURNED),
    OrderStatus.DELIVERED: (OrderStatus.RETURNED,),
    OrderStatus.CANCELLED: (),
    OrderStatus.RETURNED: (),
}

# Moving to these statuses puts the sold units back on the shelf.
STOCK_RETURNING_STATUSES = (OrderStatus.CANCELLED, OrderStatus.RETURNED)


def get_allowed_next_statuses(order: Order) -> tuple[str, ...]:
    return ALLOWED_TRANSITIONS.get(order.status, ())


@transaction.atomic
def change_order_status(*, order: Order, new_status: str, actor, note: str = "") -> Order:
    """Move an order along its workflow, recording who did it. Cancelling or returning an
    order restores its stock; delivery of a cash-on-delivery order marks it paid."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if new_status not in get_allowed_next_statuses(order):
        raise InvalidStatusChangeError(
            f"An order that is {order.get_status_display().lower()} cannot be changed "
            f"to {OrderStatus(new_status).label.lower()}."
        )
    previous_status = order.status
    order.status = new_status

    if (
        new_status == OrderStatus.DELIVERED
        and order.payment_method == PaymentMethod.CASH_ON_DELIVERY
    ):
        order.payment_status = PaymentStatus.PAID
    if new_status == OrderStatus.RETURNED and order.payment_status == PaymentStatus.PAID:
        order.payment_status = PaymentStatus.REFUNDED
    order.save(update_fields=["status", "payment_status", "updated_at"])

    if new_status in STOCK_RETURNING_STATUSES:
        inventory_services.return_sold_stock(reference=order.number, actor=actor)
        coupon_services.release_redemption(order=order)

    OrderStatusChange.objects.create(
        order=order,
        from_status=previous_status,
        to_status=new_status,
        note=note,
        changed_by=actor,
    )
    return order


def add_order_note(*, order: Order, note: str, actor) -> OrderStatusChange:
    """A staff comment on the order's timeline. Does not change its status."""
    return OrderStatusChange.objects.create(
        order=order, from_status=order.status, to_status=order.status, note=note, changed_by=actor
    )


TRACKABLE_STATUSES = (OrderStatus.PACKED, OrderStatus.SHIPPED, OrderStatus.DELIVERED)


@transaction.atomic
def set_tracking(*, order: Order, courier_name: str, tracking_number: str, actor) -> Order:
    """Record the courier and tracking number for a parcel, and log it on the timeline."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status not in TRACKABLE_STATUSES:
        raise TrackingNotAllowedError(
            "Tracking can be added once the order is packed, shipped or delivered."
        )
    order.courier_name = courier_name.strip()
    order.tracking_number = tracking_number.strip()
    order.save(update_fields=["courier_name", "tracking_number", "updated_at"])
    OrderStatusChange.objects.create(
        order=order,
        from_status=order.status,
        to_status=order.status,
        note=f"Tracking: {order.courier_name} {order.tracking_number}".strip(),
        changed_by=actor,
    )
    return order


EDITABLE_STATUSES = (OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PACKED)
DELIVERY_FIELDS = (
    "recipient_name",
    "phone_number",
    "line_1",
    "line_2",
    "city",
    "state_or_province",
    "postal_code",
)


@transaction.atomic
def update_delivery_details(*, order: Order, actor, **fields) -> Order:
    """Fix the recipient, phone or address before the parcel leaves (a typo, a changed mind).
    Once an order is shipped the details are locked, because the courier already has them."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status not in EDITABLE_STATUSES:
        raise OrderNotEditableError(
            "Delivery details can only be changed until the order is shipped."
        )
    changed = [
        name for name in DELIVERY_FIELDS if name in fields and fields[name] != getattr(order, name)
    ]
    for name in changed:
        setattr(order, name, fields[name])
    if changed:
        order.save(update_fields=[*changed, "updated_at"])
        OrderStatusChange.objects.create(
            order=order,
            from_status=order.status,
            to_status=order.status,
            note="Delivery details edited: "
            + ", ".join(name.replace("_", " ") for name in changed),
            changed_by=actor,
        )
    return order
