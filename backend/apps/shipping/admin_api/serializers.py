from rest_framework import serializers

from ..models import ShippingRule


class ShippingRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingRule
        fields = ("id", "name", "country_code", "fee_minor", "free_over_minor", "is_active")
        read_only_fields = ("id",)

    def validate_country_code(self, value: str) -> str:
        value = value.upper()
        if value != "*" and not (len(value) == 2 and value.isalpha()):
            raise serializers.ValidationError('Use a two-letter country code, or "*".')
        return value
