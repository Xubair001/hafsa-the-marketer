from datetime import timedelta

import pytest
from django.utils import timezone

from apps.coupons import services
from apps.coupons.enums import CouponKind
from apps.coupons.exceptions import CouponNotValidError
from apps.coupons.models import Coupon

from .factories import make_coupon

pytestmark = pytest.mark.django_db


def test_codes_are_kept_in_capitals_and_matched_without_regard_to_case():
    make_coupon(code="  spring-sale ")

    coupon = services.validate_code(code="Spring-Sale", subtotal_minor=100_000)

    assert coupon.code == "SPRING-SALE"


def test_a_percent_discount_can_be_capped_and_never_exceeds_the_bag():
    coupon = make_coupon(value=50, max_discount_minor=200_000)

    assert services.discount_for_subtotal(coupon=coupon, subtotal_minor=1_000_000) == 200_000
    assert services.discount_for_subtotal(coupon=coupon, subtotal_minor=100_000) == 50_000


def test_a_fixed_discount_never_exceeds_the_bag():
    coupon = make_coupon(code="FLAT", kind=CouponKind.FIXED, value=500_000)

    assert services.discount_for_subtotal(coupon=coupon, subtotal_minor=300_000) == 300_000
    assert services.discount_for_subtotal(coupon=coupon, subtotal_minor=900_000) == 500_000


@pytest.mark.parametrize(
    ("fields", "message"),
    [
        ({"is_active": False}, "not valid"),
        ({"starts_at": timezone.now() + timedelta(days=1)}, "not active yet"),
        ({"ends_at": timezone.now() - timedelta(days=1)}, "expired"),
        ({"usage_limit": 1, "times_used": 1}, "fully used"),
        ({"min_subtotal_minor": 500_000}, "Spend at least Rs.5,000"),
    ],
)
def test_a_coupon_that_does_not_apply_says_why(fields, message):
    make_coupon(**fields)

    with pytest.raises(CouponNotValidError, match=message):
        services.validate_code(code="WELCOME10", subtotal_minor=100_000)


def test_an_unknown_code_is_refused():
    with pytest.raises(CouponNotValidError, match="not valid"):
        services.validate_code(code="NOPE", subtotal_minor=100_000)


def test_redeeming_counts_a_use_and_releasing_gives_it_back_once():
    from apps.orders.tests.factories import fill_cart, make_stocked_variant, place

    coupon = make_coupon(usage_limit=2)
    order = place(fill_cart(lines=[(make_stocked_variant(code="A-1"), 1)]))

    services.redeem(coupon=coupon, order=order, email="a@example.com", discount_minor=1)
    assert Coupon.objects.get(pk=coupon.pk).times_used == 1

    services.release_redemption(order=order)
    services.release_redemption(order=order)  # a second call must not go below zero
    assert Coupon.objects.get(pk=coupon.pk).times_used == 0
