from rest_framework import serializers

from ..enums import MovementReason


class StockAdjustmentSerializer(serializers.Serializer):
    ADD_REASONS = (MovementReason.RECEIVED, MovementReason.RETURN, MovementReason.ADJUSTMENT)
    REMOVE_REASONS = (MovementReason.DAMAGED, MovementReason.ADJUSTMENT)

    action = serializers.ChoiceField(choices=["add", "remove"])
    quantity = serializers.IntegerField(min_value=1, max_value=10_000)
    reason = serializers.ChoiceField(choices=MovementReason.choices, required=False)
    note = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")

    def validate(self, attrs: dict) -> dict:
        allowed = self.ADD_REASONS if attrs["action"] == "add" else self.REMOVE_REASONS
        attrs.setdefault("reason", allowed[0])
        if attrs["reason"] not in allowed:
            raise serializers.ValidationError(
                {"reason": f"Choose one of: {', '.join(str(r) for r in allowed)}."}
            )
        return attrs


class StockOverviewSerializer(serializers.Serializer):
    """One row of the stock list: a size of a piece and how many units can be sold."""

    variant_id = serializers.IntegerField(source="id")
    product_id = serializers.IntegerField()
    product_name = serializers.CharField(source="product.name")
    product_code = serializers.CharField(source="product.code")
    size = serializers.CharField()
    sku = serializers.CharField()
    on_hand = serializers.IntegerField()
    reserved = serializers.IntegerField()
    available = serializers.IntegerField()
    threshold = serializers.IntegerField()
