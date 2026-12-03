"""Read queries for shipping prices."""

from django.db.models import QuerySet

from .models import ShippingRule
from .models.shipping_rule import REST_OF_WORLD


def list_rules() -> QuerySet[ShippingRule]:
    return ShippingRule.objects.all()


def get_rule(*, rule_id: int) -> ShippingRule | None:
    return ShippingRule.objects.filter(pk=rule_id).first()


def quote_shipping_minor(*, subtotal_minor: int, country_code: str) -> int:
    """The delivery fee for an order. A country's own rule wins over the rest-of-world rule;
    with no active rule at all, delivery is free (the shop has not set a price yet)."""
    rules = {
        rule.country_code: rule
        for rule in ShippingRule.objects.filter(
            is_active=True, country_code__in=[country_code, REST_OF_WORLD]
        )
    }
    rule = rules.get(country_code) or rules.get(REST_OF_WORLD)
    if rule is None:
        return 0
    if rule.free_over_minor is not None and subtotal_minor >= rule.free_over_minor:
        return 0
    return rule.fee_minor
