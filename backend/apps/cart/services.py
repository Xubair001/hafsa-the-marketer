"""Cart use cases. Views call these; they enforce stock and quantity rules."""

from django.db import IntegrityError, transaction

from apps.catalog import selectors as catalog_selectors
from apps.coupons import services as coupon_services
from apps.inventory import selectors as inventory_selectors

from . import selectors
from .constants import MAX_QUANTITY_PER_LINE
from .exceptions import (
    CartItemNotFoundError,
    NotEnoughStockError,
    QuantityLimitError,
    VariantUnavailableError,
)
from .models import Cart, CartItem


def get_or_create_cart(*, user=None, session_key: str | None = None) -> Cart:
    """The cart for a signed-in customer, or for a guest's browser session."""
    if user is not None:
        cart, _ = Cart.objects.get_or_create(user=user)
        return cart
    if not session_key:
        raise ValueError("A guest cart needs a session key.")
    cart, _ = Cart.objects.get_or_create(session_key=session_key)
    return cart


def _validate_quantity(*, variant_id: int, quantity: int) -> None:
    if quantity > MAX_QUANTITY_PER_LINE:
        raise QuantityLimitError(f"You can buy at most {MAX_QUANTITY_PER_LINE} of one item.")
    available = inventory_selectors.get_available_quantities(variant_ids=[variant_id])
    if available.get(variant_id, 0) < quantity:
        raise NotEnoughStockError("Sorry, there is not enough stock for that quantity.")


@transaction.atomic
def add_item(*, cart: Cart, variant_id: int, quantity: int) -> CartItem:
    """Add units of a size to the cart. Adding the same size again increases its quantity."""
    if quantity < 1:
        raise ValueError("quantity must be at least 1.")
    if catalog_selectors.get_purchasable_variant(variant_id=variant_id) is None:
        raise VariantUnavailableError("This item is no longer available.")

    item = CartItem.objects.select_for_update().filter(cart=cart, variant_id=variant_id).first()
    new_quantity = (item.quantity if item else 0) + quantity
    _validate_quantity(variant_id=variant_id, quantity=new_quantity)

    if item is None:
        try:
            return CartItem.objects.create(cart=cart, variant_id=variant_id, quantity=quantity)
        except IntegrityError:
            # A second tab added the same size at the same moment: add to its row instead.
            item = CartItem.objects.select_for_update().get(cart=cart, variant_id=variant_id)
            new_quantity = item.quantity + quantity
            _validate_quantity(variant_id=variant_id, quantity=new_quantity)
    item.quantity = new_quantity
    item.save(update_fields=["quantity", "updated_at"])
    return item


def _get_item(*, cart: Cart, item_id: int) -> CartItem:
    item = CartItem.objects.filter(cart=cart, pk=item_id).first()
    if item is None:
        raise CartItemNotFoundError("That item is not in your bag.")
    return item


@transaction.atomic
def set_item_quantity(*, cart: Cart, item_id: int, quantity: int) -> CartItem:
    if quantity < 1:
        raise ValueError("quantity must be at least 1. Use remove_item to delete a line.")
    item = _get_item(cart=cart, item_id=item_id)
    _validate_quantity(variant_id=item.variant_id, quantity=quantity)
    item.quantity = quantity
    item.save(update_fields=["quantity", "updated_at"])
    return item


def remove_item(*, cart: Cart, item_id: int) -> None:
    _get_item(cart=cart, item_id=item_id).delete()


def get_locked_cart(*, cart_id: int) -> Cart:
    """Lock a cart row until the surrounding transaction ends. Call inside transaction.atomic."""
    return Cart.objects.select_for_update().get(pk=cart_id)


def clear_cart(*, cart: Cart) -> None:
    cart.items.all().delete()
    if cart.coupon_id:
        cart.coupon = None
        cart.save(update_fields=["coupon", "updated_at"])


@transaction.atomic
def merge_guest_cart_into_user_cart(*, session_key: str, user) -> Cart:
    """On sign-in, move the guest's bag into the customer's (quantities add up, then cap)."""
    user_cart = get_or_create_cart(user=user)
    guest_cart = selectors.get_cart_for_session(session_key=session_key)
    if guest_cart is None:
        return user_cart

    for guest_item in guest_cart.items.select_related("variant"):
        existing = CartItem.objects.filter(cart=user_cart, variant_id=guest_item.variant_id).first()
        if existing:
            existing.quantity = min(existing.quantity + guest_item.quantity, MAX_QUANTITY_PER_LINE)
            existing.save(update_fields=["quantity", "updated_at"])
        else:
            CartItem.objects.create(
                cart=user_cart,
                variant_id=guest_item.variant_id,
                quantity=min(guest_item.quantity, MAX_QUANTITY_PER_LINE),
            )
    if guest_cart.coupon_id and not user_cart.coupon_id:
        user_cart.coupon_id = guest_cart.coupon_id
        user_cart.save(update_fields=["coupon", "updated_at"])
    guest_cart.delete()
    return user_cart


def apply_coupon(*, cart: Cart, code: str) -> Cart:
    """Attach a coupon code to the bag, if it works for what is in the bag right now."""
    summary = selectors.build_cart_summary(cart=cart)
    coupon = coupon_services.validate_code(code=code, subtotal_minor=summary.subtotal_minor)
    cart.coupon = coupon
    cart.save(update_fields=["coupon", "updated_at"])
    return cart


def remove_coupon(*, cart: Cart) -> Cart:
    cart.coupon = None
    cart.save(update_fields=["coupon", "updated_at"])
    return cart
