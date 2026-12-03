from apps.coupons.enums import CouponKind
from apps.coupons.models import Coupon


def make_coupon(
    *, code: str = "WELCOME10", kind: str = CouponKind.PERCENT, value: int = 10, **fields
) -> Coupon:
    return Coupon.objects.create(code=code, kind=kind, value=value, **fields)
