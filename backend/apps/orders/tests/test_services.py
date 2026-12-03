import threading

import pytest
from django.core import mail
from django.db import connection

from apps.accounts.tests.factories import make_user
from apps.cart.models import Cart
from apps.inventory.models import StockLevel, StockMovement, StockReservation
from apps.orders import services
from apps.orders.enums import OrderStatus, PaymentMethod
from apps.orders.exceptions import (
    EmptyCartError,
    OrderStockError,
    PaymentMethodNotAllowedError,
)
from apps.orders.models import Order

from .factories import ADDRESS, fill_cart, make_stocked_variant, place

pytestmark = pytest.mark.django_db


def test_cash_on_delivery_order_is_created_with_correct_totals():
    frock = make_stocked_variant(code="A-1", price_minor=1_500_000)
    kurta = make_stocked_variant(code="B-1", price_minor=800_000)
    cart = fill_cart(lines=[(frock, 2), (kurta, 1)])

    order = place(cart)

    assert order.number == f"HM-{order.pk:06d}"
    assert order.status == OrderStatus.PENDING
    assert order.email == "buyer@example.com"
    assert (order.subtotal_minor, order.shipping_minor, order.total_minor) == (
        3_800_000,
        0,
        3_800_000,
    )
    assert order.items.count() == 2


def test_stock_leaves_the_shelf_and_the_bag_is_emptied():
    variant = make_stocked_variant(code="A-1", stock=5)
    cart = fill_cart(lines=[(variant, 2)])

    order = place(cart)

    level = StockLevel.objects.get(variant=variant)
    assert (level.quantity_on_hand, level.quantity_reserved) == (3, 0)
    assert StockMovement.objects.filter(reference=order.number, quantity_change=-2).exists()
    assert cart.items.count() == 0


def test_order_keeps_the_price_it_was_bought_at():
    variant = make_stocked_variant(code="A-1", price_minor=1_000_000)
    order = place(fill_cart(lines=[(variant, 1)]))

    variant.price_minor = 2_500_000
    variant.save()

    item = order.items.get()
    assert item.unit_price_minor == 1_000_000
    assert item.product_name == "Frock A-1"
    assert Order.objects.get(pk=order.pk).total_minor == 1_000_000


def test_confirmation_email_is_sent_after_the_order_is_committed(
    django_capture_on_commit_callbacks,
):
    variant = make_stocked_variant(code="A-1")
    cart = fill_cart(lines=[(variant, 1)])

    with django_capture_on_commit_callbacks(execute=True):
        order = place(cart)

    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["buyer@example.com"]
    assert order.number in mail.outbox[0].subject


def test_signed_in_customer_is_linked_to_the_order():
    user = make_user()
    variant = make_stocked_variant(code="A-1")

    order = place(fill_cart(user=user, lines=[(variant, 1)]), user=user)

    assert order.user == user


def test_status_history_records_the_new_order():
    variant = make_stocked_variant(code="A-1")

    order = place(fill_cart(lines=[(variant, 1)]))

    change = order.status_changes.get()
    assert (change.from_status, change.to_status) == ("", OrderStatus.PENDING)


def test_empty_bag_cannot_be_ordered():
    cart = Cart.objects.create(session_key="empty")

    with pytest.raises(EmptyCartError):
        place(cart)

    assert Order.objects.count() == 0


def test_a_short_item_cancels_the_whole_order_and_restores_earlier_stock():
    plenty = make_stocked_variant(code="A-1", stock=5)
    scarce = make_stocked_variant(code="B-1", stock=3)
    cart = fill_cart(lines=[(plenty, 2), (scarce, 3)])
    # Someone else buys the scarce item while this shopper is checking out.
    StockLevel.objects.filter(variant=scarce).update(quantity_on_hand=1)

    with pytest.raises(OrderStockError) as raised:
        place(cart)

    assert "Frock B-1" in raised.value.message
    assert Order.objects.count() == 0
    assert StockReservation.objects.count() == 0
    assert StockLevel.objects.get(variant=plenty).quantity_on_hand == 5
    assert cart.items.count() == 2  # the bag is untouched so they can adjust it
    assert len(mail.outbox) == 0


def test_cash_on_delivery_is_refused_outside_pakistan():
    variant = make_stocked_variant(code="A-1")
    abroad = services.DeliveryAddress(
        recipient_name="Abroad Buyer", line_1="1 Main St", city="Dubai", country_code="AE"
    )

    with pytest.raises(PaymentMethodNotAllowedError):
        place(fill_cart(lines=[(variant, 1)]), address=abroad)


def test_card_payment_is_not_available_yet():
    variant = make_stocked_variant(code="A-1")

    with pytest.raises(PaymentMethodNotAllowedError):
        place(fill_cart(lines=[(variant, 1)]), payment_method=PaymentMethod.CARD)


@pytest.mark.django_db(transaction=True)
def test_submitting_checkout_twice_at_once_creates_one_order():
    variant = make_stocked_variant(code="A-1", stock=10)
    cart = fill_cart(lines=[(variant, 1)])
    outcomes: list[str] = []
    barrier = threading.Barrier(2)

    def submit() -> None:
        try:
            barrier.wait()
            place(cart)
            outcomes.append("placed")
        except EmptyCartError:
            outcomes.append("empty")
        finally:
            connection.close()

    threads = [threading.Thread(target=submit) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert sorted(outcomes) == ["empty", "placed"]
    assert Order.objects.count() == 1
    assert StockLevel.objects.get(variant=variant).quantity_on_hand == 9


def test_default_address_fields_are_pakistan():
    assert ADDRESS.country_code == "PK"


def test_a_coupon_reduces_the_total_and_is_counted(db):
    from apps.coupons.models import Coupon
    from apps.coupons.tests.factories import make_coupon

    coupon = make_coupon(value=10)
    cart = fill_cart(lines=[(make_stocked_variant(code="A-1", price_minor=2_000_000), 1)])
    cart.coupon = coupon
    cart.save()

    order = place(cart)

    assert (order.subtotal_minor, order.discount_minor, order.total_minor) == (
        2_000_000,
        200_000,
        1_800_000,
    )
    assert order.coupon_code == "WELCOME10"
    assert Coupon.objects.get(pk=coupon.pk).times_used == 1
    cart.refresh_from_db()
    assert cart.coupon is None


def test_an_order_is_refused_when_the_coupon_stopped_working(db):
    from apps.coupons.exceptions import CouponNotValidError
    from apps.coupons.tests.factories import make_coupon

    coupon = make_coupon(min_subtotal_minor=1_500_000)
    cart = fill_cart(lines=[(make_stocked_variant(code="A-1", price_minor=2_000_000), 1)])
    cart.coupon = coupon
    cart.save()
    coupon.min_subtotal_minor = 9_000_000  # the shop raised the minimum after the code was added
    coupon.save()

    with pytest.raises(CouponNotValidError, match="Remove the code"):
        place(cart)
    assert Order.objects.count() == 0


def test_cancelling_an_order_gives_the_coupon_use_back(db):
    from apps.accounts.tests.factories import make_user
    from apps.coupons.models import Coupon
    from apps.coupons.tests.factories import make_coupon

    coupon = make_coupon(usage_limit=1)
    cart = fill_cart(lines=[(make_stocked_variant(code="A-1"), 1)])
    cart.coupon = coupon
    cart.save()
    order = place(cart)

    services.change_order_status(
        order=order, new_status=OrderStatus.CANCELLED, actor=make_user(email="s@example.com")
    )

    assert Coupon.objects.get(pk=coupon.pk).times_used == 0


def test_delivery_fee_comes_from_the_shipping_rules(db):
    from apps.shipping.models import ShippingRule

    ShippingRule.objects.update_or_create(
        country_code="PK",
        defaults={"name": "Pakistan", "fee_minor": 30_000, "free_over_minor": 2_000_000},
    )
    small = place(fill_cart(lines=[(make_stocked_variant(code="A-1", price_minor=1_000_000), 1)]))
    big = place(
        fill_cart(
            session_key="guest-2",
            lines=[(make_stocked_variant(code="B-1", price_minor=2_500_000), 1)],
        )
    )

    assert (small.shipping_minor, small.total_minor) == (30_000, 1_030_000)
    assert (big.shipping_minor, big.total_minor) == (0, 2_500_000)
