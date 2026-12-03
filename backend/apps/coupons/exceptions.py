from apps.core.exceptions import DomainError


class CouponNotValidError(DomainError):
    """The code is unknown, switched off, expired, used up or does not fit this bag."""

    default_code = "coupon_not_valid"
