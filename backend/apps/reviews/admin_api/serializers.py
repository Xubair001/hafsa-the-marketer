from rest_framework import serializers

from ..models import Review


class AdminReviewSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_code = serializers.CharField(source="product.code", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)

    class Meta:
        model = Review
        fields = (
            "id",
            "product_name",
            "product_code",
            "product_slug",
            "author_name",
            "rating",
            "title",
            "body",
            "is_published",
            "created_at",
        )
        read_only_fields = fields


class ReviewVisibilitySerializer(serializers.Serializer):
    is_published = serializers.BooleanField()
