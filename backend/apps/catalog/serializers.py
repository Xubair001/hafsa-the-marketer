"""Output shapes for the public catalog API."""

from rest_framework import serializers

from .models import Category, Product, ProductImage, ProductVariant


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt_text", "position")
        read_only_fields = fields


LOW_STOCK_THRESHOLD = 3
MAX_PURCHASABLE_QUANTITY = 10


class ProductVariantSerializer(serializers.ModelSerializer):
    stock_status = serializers.SerializerMethodField()
    max_quantity = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = (
            "id",
            "sku",
            "size",
            "price_minor",
            "compare_at_price_minor",
            "currency",
            "stock_status",
            "max_quantity",
        )
        read_only_fields = fields

    def _available(self, variant: ProductVariant) -> int:
        return self.context.get("availability", {}).get(variant.pk, 0)

    def get_stock_status(self, variant: ProductVariant) -> str:
        available = self._available(variant)
        if available <= 0:
            return "out_of_stock"
        return "low_stock" if available <= LOW_STOCK_THRESHOLD else "in_stock"

    def get_max_quantity(self, variant: ProductVariant) -> int:
        """How many the shopper may add. Capped so exact stock levels are not exposed."""
        return min(self._available(variant), MAX_PURCHASABLE_QUANTITY)


class CategorySummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug")
        read_only_fields = fields


class ProductListSerializer(serializers.ModelSerializer):
    category = CategorySummarySerializer(read_only=True)
    cover_image = serializers.SerializerMethodField()
    hover_image = serializers.SerializerMethodField()
    starting_price_minor = serializers.IntegerField(read_only=True)
    compare_at_price_minor = serializers.SerializerMethodField()
    sizes = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "public_id",
            "code",
            "name",
            "slug",
            "category",
            "is_featured",
            "cover_image",
            "hover_image",
            "starting_price_minor",
            "compare_at_price_minor",
            "sizes",
            "updated_at",
        )
        read_only_fields = fields

    def _image_url(self, product: Product, index: int) -> str | None:
        images = list(product.images.all())
        if len(images) <= index:
            return None
        url = images[index].image.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url

    def get_cover_image(self, product: Product) -> str | None:
        return self._image_url(product, 0)

    def get_hover_image(self, product: Product) -> str | None:
        return self._image_url(product, 1)

    def get_compare_at_price_minor(self, product: Product) -> int | None:
        prices = [
            v.compare_at_price_minor for v in product.active_variants if v.compare_at_price_minor
        ]
        return min(prices) if prices else None

    def get_sizes(self, product: Product) -> list[str]:
        return [variant.size for variant in product.active_variants]


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(source="active_variants", many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + (
            "description",
            "fabric",
            "care_instructions",
            "size_chart",
            "seo_title",
            "seo_description",
            "images",
            "variants",
        )
        read_only_fields = fields


class CategoryNodeSerializer(serializers.Serializer):
    """Serializes a selectors.CategoryNode recursively."""

    id = serializers.IntegerField(source="category.id")
    name = serializers.CharField(source="category.name")
    slug = serializers.CharField(source="category.slug")
    image = serializers.SerializerMethodField()
    children = serializers.SerializerMethodField()

    def get_image(self, node) -> str | None:
        image = node.category.image
        if not image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(image.url) if request else image.url

    def get_children(self, node) -> list[dict]:
        return CategoryNodeSerializer(node.children, many=True, context=self.context).data
