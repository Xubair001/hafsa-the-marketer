"""Input and output shapes for the orders API."""

from rest_framework import serializers

from apps.accounts.models.user import phone_number_validator

from .enums import PaymentMethod
from .models import Order, OrderItem


class CheckoutInputSerializer(serializers.Serializer):
    email = serializers.EmailField()
    phone_number = serializers.CharField(max_length=16, validators=[phone_number_validator])
    recipient_name = serializers.CharField(max_length=150)
    line_1 = serializers.CharField(max_length=255)
    line_2 = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    city = serializers.CharField(max_length=100)
    state_or_province = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )
    postal_code = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    country_code = serializers.RegexField(r"^[A-Z]{2}$", required=False, default="PK")
    payment_method = serializers.ChoiceField(choices=PaymentMethod.choices)
    customer_note = serializers.CharField(
        max_length=500, required=False, allow_blank=True, default=""
    )


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "product_name",
            "product_code",
            "size",
            "quantity",
            "unit_price_minor",
            "line_total_minor",
        )
        read_only_fields = fields


class OrderDetailSerializer(serializers.ModelSerializer):
    """What the customer sees on the confirmation page. Phone and email are left out on purpose:
    the page is reachable by anyone holding the unguessable link."""

    number = serializers.CharField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    payment_method_label = serializers.CharField(
        source="get_payment_method_display", read_only=True
    )
    delivery_to = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "public_id",
            "number",
            "status",
            "status_label",
            "payment_method",
            "payment_method_label",
            "payment_status",
            "currency",
            "subtotal_minor",
            "shipping_minor",
            "discount_minor",
            "coupon_code",
            "total_minor",
            "created_at",
            "delivery_to",
            "items",
        )
        read_only_fields = fields

    def get_delivery_to(self, order: Order) -> dict:
        return {"recipient_name": order.recipient_name, "city": order.city}


class OrderInvoiceSerializer(OrderDetailSerializer):
    """Everything printed on an invoice: the full delivery address, but still no phone or email."""

    delivery_address = serializers.SerializerMethodField()

    class Meta(OrderDetailSerializer.Meta):
        fields = OrderDetailSerializer.Meta.fields + ("delivery_address",)
        read_only_fields = fields

    def get_delivery_address(self, order: Order) -> dict:
        return {
            "recipient_name": order.recipient_name,
            "line_1": order.line_1,
            "line_2": order.line_2,
            "city": order.city,
            "state_or_province": order.state_or_province,
            "postal_code": order.postal_code,
            "country_code": order.country_code,
        }


class OrderSummarySerializer(serializers.ModelSerializer):
    number = serializers.CharField(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "public_id",
            "number",
            "status",
            "status_label",
            "currency",
            "total_minor",
            "created_at",
            "item_count",
        )
        read_only_fields = fields

    def get_item_count(self, order: Order) -> int:
        return sum(item.quantity for item in order.items.all())
