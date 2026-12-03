from rest_framework import serializers

from ..enums import CouponKind
from ..models import Coupon


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = (
            "id",
            "code",
            "description",
            "kind",
            "value",
            "min_subtotal_minor",
            "max_discount_minor",
            "starts_at",
            "ends_at",
            "usage_limit",
            "times_used",
            "is_active",
            "created_at",
        )
        read_only_fields = ("id", "times_used", "created_at")

    def validate_code(self, value: str) -> str:
        value = value.strip().upper()
        if not value.replace("-", "").replace("_", "").isalnum():
            raise serializers.ValidationError("Use letters, numbers, dashes and underscores only.")
        queryset = Coupon.objects.filter(code=value)
        if self.instance is not None:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise serializers.ValidationError("A coupon with this code already exists.")
        return value

    def validate(self, attrs: dict) -> dict:
        kind = attrs.get("kind", getattr(self.instance, "kind", None))
        value = attrs.get("value", getattr(self.instance, "value", None))
        if kind == CouponKind.PERCENT and value is not None and not 1 <= value <= 100:
            raise serializers.ValidationError({"value": "A percentage must be between 1 and 100."})
        if kind == CouponKind.FIXED and value is not None and value < 1:
            raise serializers.ValidationError({"value": "The discount must be more than zero."})
        starts = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if starts and ends and ends <= starts:
            raise serializers.ValidationError({"ends_at": "The end must be after the start."})
        return attrs
