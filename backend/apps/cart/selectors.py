"""Read queries and totals for carts."""

from dataclasses import dataclass, field

from django.db.models import Prefetch

from apps.catalog.models import ProductImage
from apps.coupons import services as coupon_services
from apps.coupons.exceptions import CouponNotValidError
from apps.inventory import selectors as inventory_selectors
from apps.shipping import selectors as shipping_selectors

from .models import Cart, CartItem


@dataclass(frozen=True)
class CartLine:
    item: CartItem
    unit_price_minor: int
    line_total_minor: int
    available_quantity: int

    @property
    def is_available(self) -> bool:
        return self.available_quantity >= self.item.quantity


@dataclass(frozen=True)
class CartSummary:
    cart: Cart | None
    lines: list[CartLine] = field(default_factory=list)
    currency: str = "PKR"
    coupon_code: str = ""
    discount_minor: int = 0
    # Why the coupon is not taking effect right now (for example the bag shrank below its minimum).
    coupon_problem: str = ""
    shipping_minor: int = 0

    @property
    def item_count(self) -> int:
        return sum(line.item.quantity for line in self.lines)

    @property
    def subtotal_minor(self) -> int:
        return sum(line.line_total_minor for line in self.lines)

    @property
    def total_minor(self) -> int:
        return self.subtotal_minor - self.discount_minor + self.shipping_minor

    @property
    def has_unavailable_lines(self) -> bool:
        return any(not line.is_available for line in self.lines)


def get_cart_for_user(*, user) -> Cart | None:
    return Cart.objects.filter(user=user).first()


def get_cart_for_session(*, session_key: str) -> Cart | None:
    return Cart.objects.filter(session_key=session_key).first()


def build_cart_summary(*, cart: Cart | None, country_code: str = "PK") -> CartSummary:
    """Cart lines with live prices and stock, ready to display. No cart means an empty bag."""
    if cart is None:
        return CartSummary(cart=None)
    items = list(
        CartItem.objects.filter(cart=cart)
        .select_related("variant", "variant__product")
        .prefetch_related(
            Prefetch(
                "variant__product__images",
                queryset=ProductImage.objects.order_by("position", "id"),
            )
        )
    )
    availability = inventory_selectors.get_available_quantities(
        variant_ids=[item.variant_id for item in items]
    )
    lines = [
        CartLine(
            item=item,
            unit_price_minor=item.variant.price_minor,
            line_total_minor=item.variant.price_minor * item.quantity,
            available_quantity=availability.get(item.variant_id, 0),
        )
        for item in items
    ]
    currency = items[0].variant.currency if items else "PKR"
    subtotal_minor = sum(line.line_total_minor for line in lines)

    coupon_code, discount_minor, coupon_problem = "", 0, ""
    if cart.coupon_id and lines:
        coupon = cart.coupon
        coupon_code = coupon.code
        try:
            coupon_services.check_usable(coupon=coupon, subtotal_minor=subtotal_minor)
            discount_minor = coupon_services.discount_for_subtotal(
                coupon=coupon, subtotal_minor=subtotal_minor
            )
        except CouponNotValidError as error:
            coupon_problem = error.message
    shipping_minor = (
        shipping_selectors.quote_shipping_minor(
            subtotal_minor=subtotal_minor - discount_minor, country_code=country_code
        )
        if lines
        else 0
    )
    return CartSummary(
        cart=cart,
        lines=lines,
        currency=currency,
        coupon_code=coupon_code,
        discount_minor=discount_minor,
        coupon_problem=coupon_problem,
        shipping_minor=shipping_minor,
    )
