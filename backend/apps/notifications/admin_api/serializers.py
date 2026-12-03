from rest_framework import serializers

from apps.catalog.models import ProductVariant


class StockDemandSerializer(serializers.ModelSerializer):
    variant_id = serializers.IntegerField(source="id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_code = serializers.CharField(source="product.code", read_only=True)
    waiting = serializers.IntegerField(read_only=True)

    class Meta:
        model = ProductVariant
        fields = ("variant_id", "product_name", "product_code", "size", "waiting")
        read_only_fields = fields
