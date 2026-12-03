"""Input and output shapes for the cart API."""

from rest_framework import serializers

from .constants import MAX_QUANTITY_PER_LINE
from .selectors import CartLine, CartSummary


class AddItemInputSerializer(serializers.Serializer):
    variant_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_QUANTITY_PER_LINE, default=1)


class ApplyCouponInputSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=32)


class UpdateItemInputSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_QUANTITY_PER_LINE)


class CartLineSerializer(serializers.Serializer):
    id = serializers.IntegerField(source="item.id")
    variant_id = serializers.IntegerField(source="item.variant_id")
    product_name = serializers.CharField(source="item.variant.product.name")
    product_code = serializers.CharField(source="item.variant.product.code")
    product_slug = serializers.CharField(source="item.variant.product.slug")
    size = serializers.CharField(source="item.variant.size")
    image = serializers.SerializerMethodField()
    quantity = serializers.IntegerField(source="item.quantity")
    unit_price_minor = serializers.IntegerField()
    line_total_minor = serializers.IntegerField()
    is_available = serializers.BooleanField()
    available_quantity = serializers.IntegerField()

    def get_image(self, line: CartLine) -> str | None:
        images = list(line.item.variant.product.images.all())
        if not images:
            return None
        request = self.context.get("request")
        url = images[0].image.url
        return request.build_absolute_uri(url) if request else url


class CartSerializer(serializers.Serializer):
    lines = CartLineSerializer(many=True)
    item_count = serializers.IntegerField()
    subtotal_minor = serializers.IntegerField()
    currency = serializers.CharField()
    coupon_code = serializers.CharField()
    discount_minor = serializers.IntegerField()
    coupon_problem = serializers.CharField()
    shipping_minor = serializers.IntegerField()
    total_minor = serializers.IntegerField()
    has_unavailable_lines = serializers.BooleanField()

    @classmethod
    def for_summary(cls, summary: CartSummary, *, request) -> "CartSerializer":
        return cls(summary, context={"request": request})
