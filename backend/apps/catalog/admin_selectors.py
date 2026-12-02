"""Read queries for the admin API. Unlike the storefront, they include drafts and archived."""

from django.db.models import Count, Prefetch, Q, QuerySet

from .models import Category, Product, ProductImage, ProductVariant


def list_categories_for_admin() -> QuerySet[Category]:
    return Category.objects.select_related("parent").annotate(
        product_count=Count("products", filter=Q(products__deleted_at__isnull=True))
    )


def get_category_for_admin(*, category_id: int) -> Category | None:
    return list_categories_for_admin().filter(pk=category_id).first()


def list_products_for_admin(*, search: str = "", status: str = "") -> QuerySet[Product]:
    queryset = (
        Product.objects.select_related("category")
        .prefetch_related(
            Prefetch("images", queryset=ProductImage.objects.order_by("position", "id")),
            Prefetch("variants", queryset=ProductVariant.objects.order_by("id")),
        )
        .order_by("-created_at", "-id")
    )
    if status:
        queryset = queryset.filter(status=status)
    if search:
        queryset = queryset.filter(Q(name__icontains=search) | Q(code__icontains=search))
    return queryset


def get_product_for_admin(*, product_id: int) -> Product | None:
    return list_products_for_admin().filter(pk=product_id).first()


def get_variant_for_admin(*, variant_id: int) -> ProductVariant | None:
    return ProductVariant.objects.select_related("product").filter(pk=variant_id).first()


def get_image_for_admin(*, image_id: int) -> ProductImage | None:
    return ProductImage.objects.select_related("product").filter(pk=image_id).first()
