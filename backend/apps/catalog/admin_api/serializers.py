"""Input and output shapes for the catalog admin API."""

from rest_framework import serializers

from apps.inventory import selectors as inventory_selectors

from ..enums import ProductStatus, VariantSize
from ..models import Category, Product, ProductImage, ProductVariant
from ..services import BULK_ACTIONS


class AdminCategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)
    parent_name = serializers.CharField(source="parent.name", read_only=True, default=None)
    image = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = (
            "id",
            "name",
            "slug",
            "parent",
            "parent_name",
            "description",
            "sort_order",
            "is_active",
            "image",
            "product_count",
        )
        read_only_fields = fields

    def get_image(self, category: Category) -> str | None:
        if not category.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(category.image.url) if request else category.image.url


class CategoryInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    slug = serializers.SlugField(max_length=120, required=False)
    parent = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), required=False, allow_null=True
    )
    description = serializers.CharField(required=False, allow_blank=True)
    sort_order = serializers.IntegerField(min_value=0, required=False)
    is_active = serializers.BooleanField(required=False)
    image = serializers.ImageField(required=False)


class AdminImageSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt_text", "position")
        read_only_fields = fields

    def get_image(self, image: ProductImage) -> str:
        request = self.context.get("request")
        return request.build_absolute_uri(image.image.url) if request else image.image.url


class AdminVariantSerializer(serializers.ModelSerializer):
    on_hand = serializers.SerializerMethodField()
    reserved = serializers.SerializerMethodField()
    available = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = (
            "id",
            "sku",
            "size",
            "price_minor",
            "compare_at_price_minor",
            "currency",
            "is_active",
            "on_hand",
            "reserved",
            "available",
        )
        read_only_fields = fields

    def _snapshot(self, variant: ProductVariant) -> dict[str, int]:
        snapshots = self.context.get("stock") or {}
        if variant.pk not in snapshots:
            snapshots.update(inventory_selectors.get_stock_snapshots(variant_ids=[variant.pk]))
        return snapshots.get(variant.pk, {"on_hand": 0, "reserved": 0})

    def get_on_hand(self, variant: ProductVariant) -> int:
        return self._snapshot(variant)["on_hand"]

    def get_reserved(self, variant: ProductVariant) -> int:
        return self._snapshot(variant)["reserved"]

    def get_available(self, variant: ProductVariant) -> int:
        snapshot = self._snapshot(variant)
        return snapshot["on_hand"] - snapshot["reserved"]


class AdminProductListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    cover_image = serializers.SerializerMethodField()
    starting_price_minor = serializers.SerializerMethodField()
    available_units = serializers.SerializerMethodField()
    variant_count = serializers.SerializerMethodField()
    on_sale = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "code",
            "name",
            "slug",
            "status",
            "is_featured",
            "on_sale",
            "category_name",
            "cover_image",
            "starting_price_minor",
            "available_units",
            "variant_count",
            "created_at",
        )
        read_only_fields = fields

    def get_cover_image(self, product: Product) -> str | None:
        images = list(product.images.all())
        if not images:
            return None
        request = self.context.get("request")
        url = images[0].image.url
        return request.build_absolute_uri(url) if request else url

    def get_starting_price_minor(self, product: Product) -> int | None:
        prices = [variant.price_minor for variant in product.variants.all() if variant.is_active]
        return min(prices) if prices else None

    def get_available_units(self, product: Product) -> int:
        stock = self.context.get("stock", {})
        return sum(
            stock.get(v.pk, {"on_hand": 0, "reserved": 0})["on_hand"]
            - stock.get(v.pk, {"on_hand": 0, "reserved": 0})["reserved"]
            for v in product.variants.all()
        )

    def get_variant_count(self, product: Product) -> int:
        return len(product.variants.all())

    def get_on_sale(self, product: Product) -> bool:
        return any(
            variant.compare_at_price_minor is not None and variant.is_active
            for variant in product.variants.all()
        )


class AdminProductDetailSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    images = AdminImageSerializer(many=True, read_only=True)
    variants = AdminVariantSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = (
            "id",
            "code",
            "name",
            "slug",
            "category",
            "category_name",
            "description",
            "fabric",
            "care_instructions",
            "size_chart",
            "status",
            "is_featured",
            "seo_title",
            "seo_description",
            "created_at",
            "updated_at",
            "images",
            "variants",
        )
        read_only_fields = fields


class ProductInputSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=40)
    name = serializers.CharField(max_length=200)
    slug = serializers.SlugField(max_length=220, required=False)
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())
    description = serializers.CharField(required=False, allow_blank=True)
    fabric = serializers.CharField(max_length=100, required=False, allow_blank=True)
    care_instructions = serializers.CharField(required=False, allow_blank=True)
    size_chart = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    status = serializers.ChoiceField(choices=ProductStatus.choices, required=False)
    is_featured = serializers.BooleanField(required=False)
    seo_title = serializers.CharField(max_length=70, required=False, allow_blank=True)
    seo_description = serializers.CharField(max_length=160, required=False, allow_blank=True)

    def validate_size_chart(self, value: str) -> str:
        rows = [line.strip() for line in value.replace("\r\n", "\n").split("\n") if line.strip()]
        if rows:
            widths = {len(row.split(",")) for row in rows}
            if len(rows) < 2 or len(widths) != 1 or widths == {1}:
                raise serializers.ValidationError(
                    "Use a header line and at least one size line, each with the same number "
                    "of comma-separated columns."
                )
        return "\n".join(rows)


class ProductUpdateSerializer(ProductInputSerializer):
    """Same fields, all optional, for partial updates."""

    def __init__(self, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            field.required = False


class VariantInputSerializer(serializers.Serializer):
    sku = serializers.CharField(max_length=60)
    size = serializers.ChoiceField(choices=VariantSize.choices)
    price_minor = serializers.IntegerField(min_value=1)
    compare_at_price_minor = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    is_active = serializers.BooleanField(required=False)


class VariantUpdateSerializer(VariantInputSerializer):
    def __init__(self, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            field.required = False


class ImageUploadSerializer(serializers.Serializer):
    image = serializers.FileField()
    alt_text = serializers.CharField(max_length=200, required=False, allow_blank=True)


class ImageUpdateSerializer(serializers.Serializer):
    alt_text = serializers.CharField(max_length=200, allow_blank=True)


class ImageOrderSerializer(serializers.Serializer):
    image_ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False)


class BulkActionInputSerializer(serializers.Serializer):
    ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1), min_length=1, max_length=200
    )
    action = serializers.ChoiceField(choices=BULK_ACTIONS)
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all(), required=False)
    percent = serializers.IntegerField(min_value=-90, max_value=500, required=False, default=0)

    def validate(self, attrs: dict) -> dict:
        action, percent = attrs["action"], attrs["percent"]
        if action == "move" and "category" not in attrs:
            raise serializers.ValidationError({"category": "Choose the category to move them to."})
        if action == "start_sale" and not 1 <= percent <= 90:
            raise serializers.ValidationError({"percent": "Enter a discount between 1 and 90."})
        if action == "change_price" and (percent == 0 or percent < -90):
            raise serializers.ValidationError(
                {"percent": "Enter a change between -90 and +500 (not 0)."}
            )
        return attrs


class BulkActionResultSerializer(serializers.Serializer):
    changed = serializers.IntegerField()
    unchanged = serializers.IntegerField()
    skipped = serializers.ListField(child=serializers.DictField())


class ProductImportInputSerializer(serializers.Serializer):
    file = serializers.FileField()
    dry_run = serializers.BooleanField(required=False, default=False)


class ProductImportResultSerializer(serializers.Serializer):
    dry_run = serializers.BooleanField()
    saved = serializers.BooleanField()
    products = serializers.IntegerField()
    sizes = serializers.IntegerField()
    new_products = serializers.IntegerField()
    errors = serializers.ListField(child=serializers.DictField())
    products_created = serializers.IntegerField(required=False)
    products_updated = serializers.IntegerField(required=False)
    sizes_created = serializers.IntegerField(required=False)
    sizes_updated = serializers.IntegerField(required=False)


class PhotoMatchResultSerializer(serializers.Serializer):
    attached = serializers.IntegerField()
    products = serializers.IntegerField()
    unmatched = serializers.ListField(child=serializers.CharField())
    failed = serializers.ListField(child=serializers.CharField())
