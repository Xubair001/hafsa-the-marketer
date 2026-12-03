from rest_framework import serializers

from apps.accounts.models.user import phone_number_validator

from .. import services
from ..enums import OrderStatus
from ..models import Order, OrderItem, OrderStatusChange


class AdminOrderListSerializer(serializers.ModelSerializer):
    number = serializers.CharField(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    payment_method_label = serializers.CharField(
        source="get_payment_method_display", read_only=True
    )
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "id",
            "number",
            "status",
            "status_label",
            "payment_method_label",
            "payment_status",
            "recipient_name",
            "city",
            "currency",
            "total_minor",
            "created_at",
            "item_count",
        )
        read_only_fields = fields

    def get_item_count(self, order: Order) -> int:
        return sum(item.quantity for item in order.items.all())


class AdminOrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "product_name",
            "product_code",
            "sku",
            "size",
            "quantity",
            "unit_price_minor",
            "line_total_minor",
        )
        read_only_fields = fields


class AdminStatusChangeSerializer(serializers.ModelSerializer):
    changed_by = serializers.CharField(source="changed_by.email", default=None, read_only=True)

    class Meta:
        model = OrderStatusChange
        fields = ("from_status", "to_status", "note", "changed_by", "created_at")
        read_only_fields = fields


class AdminOrderDetailSerializer(AdminOrderListSerializer):
    items = AdminOrderItemSerializer(many=True, read_only=True)
    history = AdminStatusChangeSerializer(source="status_changes", many=True, read_only=True)
    allowed_next_statuses = serializers.SerializerMethodField()

    class Meta(AdminOrderListSerializer.Meta):
        fields = AdminOrderListSerializer.Meta.fields + (
            "public_id",
            "email",
            "phone_number",
            "line_1",
            "line_2",
            "state_or_province",
            "postal_code",
            "country_code",
            "subtotal_minor",
            "shipping_minor",
            "discount_minor",
            "coupon_code",
            "customer_note",
            "courier_name",
            "tracking_number",
            "items",
            "history",
            "allowed_next_statuses",
        )
        read_only_fields = fields

    def get_allowed_next_statuses(self, order: Order) -> list[dict[str, str]]:
        return [
            {"value": status, "label": OrderStatus(status).label}
            for status in services.get_allowed_next_statuses(order)
        ]


class StatusChangeInputSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=OrderStatus.choices)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")


class OrderNoteInputSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=255)


class TrackingInputSerializer(serializers.Serializer):
    courier_name = serializers.CharField(max_length=60)
    tracking_number = serializers.CharField(max_length=60)


class AdminCustomerSerializer(serializers.Serializer):
    email = serializers.EmailField()
    name = serializers.CharField()
    phone_number = serializers.CharField()
    orders = serializers.IntegerField()
    spent_minor = serializers.IntegerField(allow_null=True)
    last_order_at = serializers.DateTimeField()
    has_account = serializers.SerializerMethodField()

    def get_has_account(self, row: dict) -> bool:
        return bool(row["accounts"])


class DeliveryDetailsInputSerializer(serializers.Serializer):
    recipient_name = serializers.CharField(max_length=150, required=False)
    phone_number = serializers.CharField(
        max_length=16, required=False, validators=[phone_number_validator]
    )
    line_1 = serializers.CharField(max_length=255, required=False)
    line_2 = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False)
    state_or_province = serializers.CharField(max_length=100, required=False, allow_blank=True)
    postal_code = serializers.CharField(max_length=20, required=False, allow_blank=True)
