import pytest

from apps.accounts.tests.factories import make_user
from apps.cart import selectors, services
from apps.cart.constants import MAX_QUANTITY_PER_LINE
from apps.cart.exceptions import (
    CartItemNotFoundError,
    NotEnoughStockError,
    QuantityLimitError,
    VariantUnavailableError,
)
from apps.cart.models import Cart
from apps.catalog.enums import ProductStatus
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory.tests.factories import make_location, stock_up

pytestmark = pytest.mark.django_db


@pytest.fixture
def location():
    return make_location()


@pytest.fixture
def variant(location):
    variant = make_variant(product=make_product(category=make_category()), price_minor=1_500_000)
    stock_up(variant=variant, location=location, quantity=5)
    return variant


@pytest.fixture
def guest_cart():
    return services.get_or_create_cart(session_key="guest-session-1")


def test_guest_and_customer_carts_are_separate_and_reused(guest_cart):
    user = make_user()

    assert services.get_or_create_cart(session_key="guest-session-1") == guest_cart
    customer_cart = services.get_or_create_cart(user=user)

    assert customer_cart != guest_cart
    assert services.get_or_create_cart(user=user) == customer_cart


def test_adding_the_same_size_twice_increases_quantity(guest_cart, variant):
    services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=1)
    services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=2)

    assert guest_cart.items.get().quantity == 3


def test_cannot_add_more_than_the_stock_available(guest_cart, variant):
    with pytest.raises(NotEnoughStockError):
        services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=6)

    assert guest_cart.items.count() == 0


def test_cannot_exceed_stock_by_adding_in_steps(guest_cart, variant):
    services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=4)

    with pytest.raises(NotEnoughStockError):
        services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=2)

    assert guest_cart.items.get().quantity == 4


def test_quantity_is_capped_per_line(guest_cart, location):
    plenty = make_variant(product=make_product(category=make_category(), code="BIG-1"))
    stock_up(variant=plenty, location=location, quantity=50)

    with pytest.raises(QuantityLimitError):
        services.add_item(cart=guest_cart, variant_id=plenty.pk, quantity=MAX_QUANTITY_PER_LINE + 1)


def test_draft_products_cannot_be_added(guest_cart, location):
    draft = make_variant(
        product=make_product(category=make_category(), code="DRAFT-1", status=ProductStatus.DRAFT)
    )
    stock_up(variant=draft, location=location, quantity=5)

    with pytest.raises(VariantUnavailableError):
        services.add_item(cart=guest_cart, variant_id=draft.pk, quantity=1)


def test_inactive_variants_cannot_be_added(guest_cart, location):
    inactive = make_variant(product=make_product(category=make_category()), is_active=False)
    stock_up(variant=inactive, location=location, quantity=5)

    with pytest.raises(VariantUnavailableError):
        services.add_item(cart=guest_cart, variant_id=inactive.pk, quantity=1)


def test_set_quantity_and_remove(guest_cart, variant):
    item = services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=1)

    services.set_item_quantity(cart=guest_cart, item_id=item.pk, quantity=4)
    assert guest_cart.items.get().quantity == 4

    services.remove_item(cart=guest_cart, item_id=item.pk)
    assert guest_cart.items.count() == 0


def test_cannot_touch_another_carts_item(guest_cart, variant):
    other = services.get_or_create_cart(session_key="someone-else")
    item = services.add_item(cart=other, variant_id=variant.pk, quantity=1)

    with pytest.raises(CartItemNotFoundError):
        services.remove_item(cart=guest_cart, item_id=item.pk)
    with pytest.raises(CartItemNotFoundError):
        services.set_item_quantity(cart=guest_cart, item_id=item.pk, quantity=2)


def test_summary_totals_and_availability_flags(guest_cart, variant):
    services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=2)

    summary = selectors.build_cart_summary(cart=guest_cart)

    assert summary.item_count == 2
    assert summary.subtotal_minor == 3_000_000
    assert summary.lines[0].is_available is True
    assert summary.has_unavailable_lines is False


def test_summary_flags_lines_that_sold_out_since_they_were_added(guest_cart, variant, location):
    from apps.inventory import services as inventory_services

    services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=3)
    inventory_services.remove_stock(variant_id=variant.pk, location=location, quantity=4)

    summary = selectors.build_cart_summary(cart=guest_cart)

    assert summary.has_unavailable_lines is True


def test_guest_bag_merges_into_customer_bag_on_sign_in(guest_cart, variant, location):
    user = make_user()
    services.add_item(cart=guest_cart, variant_id=variant.pk, quantity=2)
    customer_cart = services.get_or_create_cart(user=user)
    services.add_item(cart=customer_cart, variant_id=variant.pk, quantity=1)

    merged = services.merge_guest_cart_into_user_cart(session_key="guest-session-1", user=user)

    assert merged.items.get().quantity == 3
    assert not Cart.objects.filter(session_key="guest-session-1").exists()


def test_merging_without_a_guest_bag_is_harmless():
    user = make_user()

    merged = services.merge_guest_cart_into_user_cart(session_key="never-used", user=user)

    assert merged.user == user
