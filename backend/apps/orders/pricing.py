"""Order pricing rules in one place, so checkout and the bag always agree."""

from apps.shipping import selectors as shipping_selectors

DOMESTIC_COUNTRY_CODE = "PK"


def shipping_fee_minor(*, subtotal_minor: int, country_code: str) -> int:
    """Delivery cost from the shop's shipping rules (set in the admin area)."""
    return shipping_selectors.quote_shipping_minor(
        subtotal_minor=subtotal_minor, country_code=country_code
    )
