"""Shipping rule use cases (staff only)."""

from .models import ShippingRule


def create_rule(**fields) -> ShippingRule:
    return ShippingRule.objects.create(**fields)


def update_rule(*, rule: ShippingRule, **fields) -> ShippingRule:
    for name, value in fields.items():
        setattr(rule, name, value)
    rule.save()
    return rule


def delete_rule(*, rule: ShippingRule) -> None:
    rule.delete()
