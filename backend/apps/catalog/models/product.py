from django.db import models
from django.db.models import F, Q

from apps.core.models import SoftDeleteModel, TimeStampedModel, UuidModel

from ..enums import ProductStatus, VariantSize
from .category import Category


class Product(UuidModel, TimeStampedModel, SoftDeleteModel):
    """A garment shown in the shop. Sizes and prices live on its variants."""

    code = models.CharField(
        max_length=40, unique=True, help_text="Brand product code, for example NP-885."
    )
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    description = models.TextField(blank=True)
    fabric = models.CharField(max_length=100, blank=True)
    care_instructions = models.TextField(blank=True)
    size_chart = models.TextField(
        blank=True,
        help_text="One row per line, columns separated by commas. The first line is the header.",
    )
    status = models.CharField(
        max_length=10, choices=ProductStatus.choices, default=ProductStatus.DRAFT, db_index=True
    )
    is_featured = models.BooleanField(default=False)
    seo_title = models.CharField(max_length=70, blank=True)
    seo_description = models.CharField(max_length=160, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"], name="catalog_product_status_new")
        ]

    def __str__(self) -> str:
        return f"{self.code} {self.name}"


class ProductVariant(TimeStampedModel):
    """One purchasable size of a product, with its own SKU and price."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    sku = models.CharField(max_length=60, unique=True)
    size = models.CharField(max_length=12, choices=VariantSize.choices)
    price_minor = models.PositiveIntegerField(help_text="Price in paisa (PKR minor units).")
    compare_at_price_minor = models.PositiveIntegerField(
        null=True, blank=True, help_text="Original price, shown struck through when on sale."
    )
    currency = models.CharField(max_length=3, default="PKR")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["product", "size"], name="catalog_variant_unique_size"),
            models.CheckConstraint(
                condition=Q(compare_at_price_minor__isnull=True)
                | Q(compare_at_price_minor__gt=F("price_minor")),
                name="catalog_variant_compare_price_above_price",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.sku} ({self.size})"


class ProductImage(TimeStampedModel):
    """A photo of a product. Lowest position is the cover image."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="products/%Y/%m/")
    alt_text = models.CharField(max_length=200, blank=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self) -> str:
        return f"{self.product.code} image {self.position}"
