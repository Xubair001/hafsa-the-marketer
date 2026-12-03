"""Coupon rules and use cases. Everything that decides "does this code work, and for how much"
lives here, so the bag, checkout and the admin always agree."""

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.core.formatting import format_rupees

from . import selectors
from .enums import CouponKind
from .exceptions import CouponNotValidError
from .models import Coupon, CouponRedemption

GENERIC_MESSAGE = "That code is not valid."


def discount_for_subtotal(*, coupon: Coupon, subtotal_minor: int) -> int:
    """How much the coupon takes off a bag worth `subtotal_minor`. Never more than the bag."""
    if coupon.kind == CouponKind.PERCENT:
        amount = subtotal_minor * coupon.value // 100
        if coupon.max_discount_minor is not None:
            amount = min(amount, coupon.max_discount_minor)
    else:
        amount = coupon.value
    return min(amount, subtotal_minor)


def check_usable(*, coupon: Coupon | None, subtotal_minor: int) -> Coupon:
    """Raise CouponNotValidError, with a message a customer can act on, unless the coupon works."""
    now = timezone.now()
    if coupon is None or not coupon.is_active:
        raise CouponNotValidError(GENERIC_MESSAGE)
    if coupon.starts_at and now < coupon.starts_at:
        raise CouponNotValidError("That code is not active yet.")
    if coupon.ends_at and now > coupon.ends_at:
        raise CouponNotValidError("That code has expired.")
    if coupon.usage_limit is not None and coupon.times_used >= coupon.usage_limit:
        raise CouponNotValidError("That code has been fully used.")
    if subtotal_minor < coupon.min_subtotal_minor:
        raise CouponNotValidError(
            f"Spend at least {format_rupees(coupon.min_subtotal_minor)} to use that code."
        )
    return coupon


def validate_code(*, code: str, subtotal_minor: int) -> Coupon:
    return check_usable(
        coupon=selectors.get_coupon_by_code(code=code), subtotal_minor=subtotal_minor
    )


@transaction.atomic
def redeem(*, coupon: Coupon, order, email: str, discount_minor: int) -> CouponRedemption:
    """Count one use of the coupon for an order. The coupon row is locked, so the usage limit
    holds even when two customers check out with the last use at the same moment."""
    locked = Coupon.objects.select_for_update().get(pk=coupon.pk)
    check_usable(coupon=locked, subtotal_minor=order.subtotal_minor)
    locked.times_used += 1
    locked.save(update_fields=["times_used", "updated_at"])
    return CouponRedemption.objects.create(
        coupon=locked, order=order, email=email, discount_minor=discount_minor
    )


@transaction.atomic
def release_redemption(*, order) -> None:
    """Give the use back when an order is cancelled or returned. Safe to call more than once."""
    redemption = CouponRedemption.objects.select_for_update().filter(order=order).first()
    if redemption is None:
        return
    Coupon.objects.filter(pk=redemption.coupon_id, times_used__gt=0).update(
        times_used=F("times_used") - 1
    )
    redemption.delete()


def create_coupon(**fields) -> Coupon:
    return Coupon.objects.create(**fields)


def update_coupon(*, coupon: Coupon, **fields) -> Coupon:
    for name, value in fields.items():
        setattr(coupon, name, value)
    coupon.save()
    return coupon
