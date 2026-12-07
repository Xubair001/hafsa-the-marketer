"""Catalog write use cases used by the admin API. Each change also refreshes the website cache."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.text import slugify

from apps.core.revalidation import request_storefront_refresh

from .enums import ProductStatus
from .exceptions import (
    CatalogItemNotFoundError,
    CategoryNotEmptyError,
    DuplicateValueError,
    InvalidCatalogDataError,
)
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
    "size_chart",
    "status",
    "is_featured",
    "seo_title",
    "seo_description",
}
VARIANT_FIELDS = {"sku", "size", "price_minor", "compare_at_price_minor", "is_active"}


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
    return category


def delete_category(*, category: Category) -> None:
    """Remove an empty category. One that still holds products or sub-categories is refused,
    so nothing in the shop is ever left without a home."""
    if category.children.exists():
        raise CategoryNotEmptyError(
            "This category has sub-categories. Move or delete them first, or hide it instead."
        )
    if Product.all_objects.filter(category=category).exists():
        raise CategoryNotEmptyError(
            "This category still has products. Move them to another category first, "
            "or hide the category instead."
        )
    category.delete()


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
    if previous_slug != product.slug:
        request_storefront_refresh([f"product:{previous_slug}"])
        # Links people already shared, and search results, keep working after a rename.
        from apps.content.services import free_path, save_redirect

        free_path(path=f"/products/{product.slug}")
        save_redirect(from_path=f"/products/{previous_slug}", to_path=f"/products/{product.slug}")
    return product


def delete_product(*, product: Product) -> None:
    """Soft delete: the product disappears from the shop but past orders still reference it.
    Its code and web address are freed, so the owner can reuse them for a new product."""
    previous_slug = product.slug
    product.code = f"{product.code}-X{product.pk}"[:40]
    product.slug = f"{product.slug}-deleted-{product.pk}"[:220]
    product.deleted_at = timezone.now()
    product.save(update_fields=["code", "slug", "deleted_at"])
    request_storefront_refresh([f"product:{previous_slug}", "products"])


@transaction.atomic
def duplicate_product(*, product: Product) -> Product:
    """A draft copy with the same details and sizes (prices, no stock, no photos)."""
    code = f"{product.code}-COPY"[:40]
    counter = 2
    while Product.all_objects.filter(code=code).exists():
        code = f"{product.code}-COPY{counter}"[:40]
        counter += 1
    copy = Product(
        code=code,
        slug=slugify(code),
        name=f"{product.name} (copy)"[:200],
        category=product.category,
        description=product.description,
        fabric=product.fabric,
        care_instructions=product.care_instructions,
        size_chart=product.size_chart,
        status=ProductStatus.DRAFT,
        is_featured=False,
        seo_title=product.seo_title,
        seo_description=product.seo_description,
    )
    _save_or_conflict(copy, what="A product with that code or address")
    for variant in product.variants.all():
        ProductVariant.objects.create(
            product=copy,
            sku=f"{code}-{variant.size}"[:60],
            size=variant.size,
            price_minor=variant.price_minor,
            compare_at_price_minor=variant.compare_at_price_minor,
            currency=variant.currency,
            is_active=variant.is_active,
        )
    return copy


# --- Bulk actions ------------------------------------------------------------------------------

WHOLE_RUPEE = 100  # prices are kept in paisa; sales and price changes land on whole rupees


def _round_to_rupee(paisa: float) -> int:
    return max(int(round(paisa / WHOLE_RUPEE)) * WHOLE_RUPEE, WHOLE_RUPEE)


def _start_sale(product: Product, percent: int) -> bool:
    """Take `percent` off. The price before the sale is kept as the crossed-out price, and
    running a sale twice never stacks discounts: it always works from the original price."""
    changed = False
    for variant in product.variants.all():
        original = variant.compare_at_price_minor or variant.price_minor
        sale_price = _round_to_rupee(original * (100 - percent) / 100)
        if sale_price >= original:
            continue
        update_variant(variant=variant, price_minor=sale_price, compare_at_price_minor=original)
        changed = True
    return changed


def _end_sale(product: Product) -> bool:
    changed = False
    for variant in product.variants.filter(compare_at_price_minor__isnull=False):
        original = variant.compare_at_price_minor
        update_variant(variant=variant, price_minor=original, compare_at_price_minor=None)
        changed = True
    return changed


def _change_price(product: Product, percent: int) -> bool:
    """Raise or lower every size by `percent`. A running sale moves with it, keeping its ratio."""
    changed = False
    factor = (100 + percent) / 100
    for variant in product.variants.all():
        new_price = _round_to_rupee(variant.price_minor * factor)
        new_compare = (
            _round_to_rupee(variant.compare_at_price_minor * factor)
            if variant.compare_at_price_minor
            else None
        )
        if new_compare is not None and new_compare <= new_price:
            new_compare = None
        if new_price == variant.price_minor and new_compare == variant.compare_at_price_minor:
            continue
        update_variant(variant=variant, price_minor=new_price, compare_at_price_minor=new_compare)
        changed = True
    return changed


BULK_ACTIONS = (
    "publish",
    "hide",
    "delete",
    "move",
    "feature",
    "unfeature",
    "start_sale",
    "end_sale",
    "change_price",
)


@transaction.atomic
def apply_bulk_action(
    *, products: list[Product], action: str, category: Category | None = None, percent: int = 0
) -> dict:
    """Do one thing to many products. Returns how many changed and which were skipped, and why,
    so a half-finished product is reported rather than published by accident."""
    changed = 0
    skipped: list[dict] = []
    for product in products:
        try:
            with transaction.atomic():  # a product that fails leaves no half-applied change behind
                did = _apply_to_one(product, action=action, category=category, percent=percent)
        except (InvalidCatalogDataError, DuplicateValueError) as error:
            skipped.append({"id": product.pk, "name": product.name, "reason": str(error)})
            continue
        changed += 1 if did else 0
    return {
        "changed": changed,
        "unchanged": len(products) - changed - len(skipped),
        "skipped": skipped,
    }


def _apply_to_one(
    product: Product, *, action: str, category: Category | None, percent: int
) -> bool:
    """Apply one action to one product. Returns False when there was nothing to change."""
    if action == "publish":
        if product.status == ProductStatus.ACTIVE:
            return False
        update_product(product=product, status=ProductStatus.ACTIVE)
    elif action == "hide":
        if product.status != ProductStatus.ACTIVE:
            return False
        update_product(product=product, status=ProductStatus.ARCHIVED)
    elif action == "delete":
        delete_product(product=product)
    elif action == "move":
        if category is None or product.category_id == category.pk:
            return False
        update_product(product=product, category=category)
    elif action in ("feature", "unfeature"):
        wanted = action == "feature"
        if product.is_featured == wanted:
            return False
        update_product(product=product, is_featured=wanted)
    elif action == "start_sale":
        return _start_sale(product, percent)
    elif action == "end_sale":
        return _end_sale(product)
    elif action == "change_price":
        return _change_price(product, percent)
    else:
        raise InvalidCatalogDataError("That action is not available.")
    return True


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
    return variant


def update_variant(*, variant: ProductVariant, **fields) -> ProductVariant:
    for key, value in fields.items():
        if key in VARIANT_FIELDS:
            setattr(variant, key, value)
    _check_sale_price(variant)
    _save_or_conflict(variant, what="That size or SKU already exists for this product,")
    return variant


# --- Images ------------------------------------------------------------------------------------


@transaction.atomic
def add_product_image(*, product: Product, uploaded_file, alt_text: str = "") -> ProductImage:
    """Process and attach a photo. New photos go to the end of the gallery."""
    processed = process_uploaded_image(uploaded_file=uploaded_file)
    position = product.images.count()
    image = ProductImage(product=product, alt_text=alt_text, position=position)
    image.image.save(f"{product.slug}-{position + 1}.webp", processed, save=True)
    return image


def update_image_alt_text(*, image: ProductImage, alt_text: str) -> ProductImage:
    image.alt_text = alt_text
    image.save(update_fields=["alt_text", "updated_at"])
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
