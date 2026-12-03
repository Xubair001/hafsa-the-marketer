from rest_framework import serializers

from apps.exchanges import services
from apps.exchanges.enums import ExchangeStatus
from apps.exchanges.models import ExchangeRequest


class AdminExchangeSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    reason_label = serializers.CharField(source="get_reason_display", read_only=True)
    order_number = serializers.CharField(source="order.number", read_only=True)
    order_id = serializers.IntegerField(read_only=True)
    customer_name = serializers.CharField(source="order.recipient_name", read_only=True)
    customer_email = serializers.CharField(source="order.email", read_only=True)
    product_name = serializers.CharField(source="order_item.product_name", read_only=True)
    quantity = serializers.IntegerField(source="order_item.quantity", read_only=True)
    current_size = serializers.CharField(source="order_item.size", read_only=True)
    requested_size = serializers.CharField(source="requested_variant.size", read_only=True)
    allowed_next_statuses = serializers.SerializerMethodField()

    class Meta:
        model = ExchangeRequest
        fields = (
            "id",
            "order_id",
            "order_number",
            "customer_name",
            "customer_email",
            "product_name",
            "quantity",
            "current_size",
            "requested_size",
            "reason",
            "reason_label",
            "note",
            "status",
            "status_label",
            "staff_note",
            "created_at",
            "resolved_at",
            "allowed_next_statuses",
        )
        read_only_fields = fields

    def get_allowed_next_statuses(self, exchange: ExchangeRequest) -> list[dict[str, str]]:
        return [
            {"value": status, "label": ExchangeStatus(status).label}
            for status in services.get_allowed_next_statuses(exchange)
        ]


class ResolveExchangeInputSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ExchangeStatus.choices)
    staff_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
