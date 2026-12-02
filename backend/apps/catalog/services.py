"""Catalog write use cases used by the admin API. Each change also refreshes the website cache."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils.text import slugify

from apps.core.revalidation import request_storefront_refresh

from .enums import ProductStatus
from .exceptions import CatalogItemNotFoundError, DuplicateValueError, InvalidCatalogDataError
from .image_processing import process_uploaded_image
from .models import Category, Product, ProductImage, ProductVariant

CATEGORY_FIELDS = {"name", "slug", "parent", "description", "sort_order", "is_active"}
PRODUCT_FIELDS = {
    "code",
    "name",
    "slug",
    "category",
    "description",
    "fabric",
    "care_instructions",
    "status",
    "is_featured",
    "seo_title",
    "seo_description",
}
VARIANT_FIELDS = {"sku", "size", "price_minor", "compare_at_price_minor", "is_active"}


def _refresh_product(product: Product) -> None:
    request_storefront_refresh([f"product:{product.slug}", "products"])


def _refresh_categories() -> None:
    request_storefront_refresh(["categories", "products"])


def _save_or_conflict(instance, *, what: str) -> None:
    """Save, turning unique-constraint clashes into a friendly error."""
    try:
        with transaction.atomic():
            instance.full_clean(validate_unique=False)
            instance.save()
    except IntegrityError as error:
        raise DuplicateValueError(f"{what} already exists. Please choose another.") from error
    except ValidationError as error:
        raise InvalidCatalogDataError("; ".join(error.messages)) from error


# --- Categories --------------------------------------------------------------------------------


def create_category(*, name: str, slug: str | None = None, image=None, **fields) -> Category:
    category = Category(
        name=name,
        slug=slug or slugify(name),
        **{key: value for key, value in fields.items() if key in CATEGORY_FIELDS},
    )
    if image is not None:
        category.image.save(
            f"{category.slug}.webp", process_uploaded_image(uploaded_file=image), save=False
        )
    _save_or_conflict(category, what="A category with that name or address")
    _refresh_categories()
    return category


def update_category(*, category: Category, image=None, **fields) -> Category:
    for key, value in fields.items():
        if key in CATEGORY_FIELDS:
            setattr(category, key, value)
    if image is not None:
        category.image.save(
            f"{category.slug}.webp", process_uploaded_image(uploaded_file=image), save=False
        )
    _save_or_conflict(category, what="A category with that name or address")
    _refresh_categories()
    return category


# --- Products ----------------------------------------------------------------------------------


def _ensure_ready_to_publish(product: Product) -> None:
    """A live product needs something to buy and something to look at."""
    problems = []
    if not product.pk or not product.variants.filter(is_active=True).exists():
        problems.append("at least one size with a price")
    if not product.pk or not product.images.exists():
        problems.append("at least one photo")
    if problems:
        raise InvalidCatalogDataError(
            f"Before publishing, add {' and '.join(problems)}. "
            "You can keep it as a draft meanwhile."
        )


def create_product(
    *, code: str, name: str, category: Category, slug: str | None = None, **fields
) -> Product:
    """New products start as drafts, so nothing half-finished appears in the shop."""
    values = {key: value for key, value in fields.items() if key in PRODUCT_FIELDS}
    values.setdefault("status", ProductStatus.DRAFT)
    if values["status"] == ProductStatus.ACTIVE:
        _ensure_ready_to_publish(Product())  # a brand-new product has no sizes or photos yet
    product = Product(code=code, name=name, category=category, slug=slug or slugify(code), **values)
    _save_or_conflict(product, what="A product with that code or address")
    _refresh_product(product)
    return product


def update_product(*, product: Product, **fields) -> Product:
    previous_slug = product.slug
    becoming_live = (
        fields.get("status") == ProductStatus.ACTIVE and product.status != ProductStatus.ACTIVE
    )
    if becoming_live:
        _ensure_ready_to_publish(product)
    for key, value in fields.items():
        if key in PRODUCT_FIELDS:
            setattr(product, key, value)
    _save_or_conflict(product, what="A product with that code or address")
    _refresh_product(product)
    if previous_slug != product.slug:
        request_storefront_refresh([f"product:{previous_slug}"])
    return product


def delete_product(*, product: Product) -> None:
    """Soft delete: the product disappears from the shop but past orders still reference it."""
    product.soft_delete()
    _refresh_product(product)


# --- Variants ----------------------------------------------------------------------------------


def _check_sale_price(variant: ProductVariant) -> None:
    compare_at = variant.compare_at_price_minor
    if compare_at is not None and compare_at <= variant.price_minor:
        raise InvalidCatalogDataError(
            "The original (crossed-out) price must be higher than the selling price."
        )


def create_variant(*, product: Product, **fields) -> ProductVariant:
    variant = ProductVariant(
        product=product, **{k: v for k, v in fields.items() if k in VARIANT_FIELDS}
    )
    _check_sale_price(variant)
    _save_or_conflict(variant, what="That size or SKU already exists for this product,")
    _refresh_product(product)
    return variant


def update_variant(*, variant: ProductVariant, **fields) -> ProductVariant:
    for key, value in fields.items():
        if key in VARIANT_FIELDS:
            setattr(variant, key, value)
    _check_sale_price(variant)
    _save_or_conflict(variant, what="That size or SKU already exists for this product,")
    _refresh_product(variant.product)
    return variant


# --- Images ------------------------------------------------------------------------------------


@transaction.atomic
def add_product_image(*, product: Product, uploaded_file, alt_text: str = "") -> ProductImage:
    """Process and attach a photo. New photos go to the end of the gallery."""
    processed = process_uploaded_image(uploaded_file=uploaded_file)
    position = product.images.count()
    image = ProductImage(product=product, alt_text=alt_text, position=position)
    image.image.save(f"{product.slug}-{position + 1}.webp", processed, save=True)
    _refresh_product(product)
    return image


def update_image_alt_text(*, image: ProductImage, alt_text: str) -> ProductImage:
    image.alt_text = alt_text
    image.save(update_fields=["alt_text", "updated_at"])
    _refresh_product(image.product)
    return image


@transaction.atomic
def remove_product_image(*, image: ProductImage) -> None:
    product = image.product
    image.image.delete(save=False)
    image.delete()
    for position, remaining in enumerate(product.images.order_by("position", "id")):
        if remaining.position != position:
            remaining.position = position
            remaining.save(update_fields=["position", "updated_at"])
    _refresh_product(product)


@transaction.atomic
def reorder_product_images(*, product: Product, ordered_image_ids: list[int]) -> None:
    """Set gallery order. The first image is the cover. Must list every image exactly once."""
    existing = {image.pk: image for image in product.images.all()}
    if sorted(ordered_image_ids) != sorted(existing):
        raise CatalogItemNotFoundError("The image list does not match this product's photos.")
    for position, image_id in enumerate(ordered_image_ids):
        image = existing[image_id]
        if image.position != position:
            image.position = position
            image.save(update_fields=["position", "updated_at"])
    _refresh_product(product)
