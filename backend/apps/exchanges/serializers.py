"""Input and output shapes for the exchange API."""

from rest_framework import serializers

from apps.catalog.enums import VariantSize

from .enums import ExchangeReason
from .models import ExchangeRequest


class ExchangeCreateSerializer(serializers.Serializer):
    order = serializers.UUIDField()
    item_id = serializers.IntegerField(min_value=1)
    requested_size = serializers.ChoiceField(choices=VariantSize.choices)
    reason = serializers.ChoiceField(choices=ExchangeReason.choices)
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    # Guests prove the order is theirs with the email they ordered with; signed-in owners skip it.
    email = serializers.EmailField(required=False, allow_blank=True, default="")


class ExchangeSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    reason_label = serializers.CharField(source="get_reason_display", read_only=True)
    product_name = serializers.CharField(source="order_item.product_name", read_only=True)
    current_size = serializers.CharField(source="order_item.size", read_only=True)
    requested_size = serializers.CharField(source="requested_variant.size", read_only=True)

    class Meta:
        model = ExchangeRequest
        fields = (
            "id",
            "order_item_id",
            "product_name",
            "current_size",
            "requested_size",
            "reason",
            "reason_label",
            "note",
            "status",
            "status_label",
            "staff_note",
            "created_at",
        )
        read_only_fields = fields


class ExchangeOptionItemSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    product_name = serializers.CharField()
    size = serializers.CharField()
    has_open_request = serializers.BooleanField()
    available_sizes = serializers.ListField(child=serializers.CharField())


class ExchangeOptionsSerializer(serializers.Serializer):
    window_days = serializers.IntegerField()
    deadline = serializers.DateTimeField(allow_null=True)
    items = ExchangeOptionItemSerializer(many=True)
    requests = ExchangeSerializer(many=True)
