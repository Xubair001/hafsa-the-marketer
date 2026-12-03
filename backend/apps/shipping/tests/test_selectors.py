import pytest

from apps.shipping import selectors
from apps.shipping.models import ShippingRule

pytestmark = pytest.mark.django_db


def set_pakistan_rule(**fields) -> None:
    ShippingRule.objects.update_or_create(
        country_code="PK", defaults={"name": "Pakistan", **fields}
    )


def quote(subtotal: int, country: str = "PK") -> int:
    return selectors.quote_shipping_minor(subtotal_minor=subtotal, country_code=country)


def test_with_no_rules_delivery_is_free():
    assert quote(500_000) == 0


def test_a_flat_fee_applies_below_the_free_delivery_amount():
    set_pakistan_rule(fee_minor=25_000, free_over_minor=1_000_000)

    assert quote(900_000) == 25_000
    assert quote(1_000_000) == 0


def test_a_countrys_own_rule_beats_the_rest_of_world_rule():
    ShippingRule.objects.create(name="Rest of world", country_code="*", fee_minor=350_000)
    ShippingRule.objects.create(name="UAE", country_code="AE", fee_minor=200_000)

    assert quote(100_000, "AE") == 200_000
    assert quote(100_000, "GB") == 350_000


def test_inactive_rules_are_ignored_and_no_rule_means_free():
    set_pakistan_rule(fee_minor=25_000, is_active=False)

    assert quote(100_000) == 0
    assert quote(100_000, "GB") == 0
