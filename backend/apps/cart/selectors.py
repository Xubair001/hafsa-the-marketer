"""Read queries and totals for carts."""

from dataclasses import dataclass, field

from django.db.models import Prefetch

from apps.catalog.models import ProductImage
from apps.inventory import selectors as inventory_selectors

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

    @property
    def item_count(self) -> int:
        return sum(line.item.quantity for line in self.lines)

    @property
    def subtotal_minor(self) -> int:
        return sum(line.line_total_minor for line in self.lines)

    @property
    def has_unavailable_lines(self) -> bool:
        return any(not line.is_available for line in self.lines)


def get_cart_for_user(*, user) -> Cart | None:
    return Cart.objects.filter(user=user).first()


def get_cart_for_session(*, session_key: str) -> Cart | None:
    return Cart.objects.filter(session_key=session_key).first()


def build_cart_summary(*, cart: Cart | None) -> CartSummary:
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
    return CartSummary(cart=cart, lines=lines, currency=currency)
