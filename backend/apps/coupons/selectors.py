"""Read queries for coupons."""

from django.db.models import QuerySet

from .models import Coupon


def list_coupons() -> QuerySet[Coupon]:
    return Coupon.objects.all()


def get_coupon(*, coupon_id: int) -> Coupon | None:
    return Coupon.objects.filter(pk=coupon_id).first()


def get_coupon_by_code(*, code: str) -> Coupon | None:
    return Coupon.objects.filter(code=code.strip().upper()).first()
