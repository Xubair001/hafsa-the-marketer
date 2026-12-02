"""Helpers for creating catalog test data."""

from django.core.files.uploadedfile import SimpleUploadedFile

from apps.catalog.enums import ProductStatus, VariantSize
from apps.catalog.models import Category, Product, ProductImage, ProductVariant

_ONE_PIXEL_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f"
    b"\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfe\xa7\x9a\xa0\xa0\x00"
    b"\x00\x00\x00IEND\xaeB`\x82"
)


def make_category(*, name: str = "Pret", parent: Category | None = None, **fields) -> Category:
    slug = fields.pop("slug", name.lower().replace(" ", "-"))
    return Category.objects.create(name=name, slug=slug, parent=parent, **fields)


def make_product(
    *,
    category: Category,
    code: str = "NP-100",
    name: str = "Test Frock",
    status: str = ProductStatus.ACTIVE,
    **fields,
) -> Product:
    slug = fields.pop("slug", code.lower())
    return Product.objects.create(
        category=category, code=code, name=name, slug=slug, status=status, **fields
    )


def make_variant(
    *, product: Product, size: str = VariantSize.M, price_minor: int = 1_000_000, **fields
) -> ProductVariant:
    sku = fields.pop("sku", f"{product.code}-{size}")
    return ProductVariant.objects.create(
        product=product, sku=sku, size=size, price_minor=price_minor, **fields
    )


def make_image(*, product: Product, position: int = 0) -> ProductImage:
    upload = SimpleUploadedFile(f"{product.code}-{position}.png", _ONE_PIXEL_PNG, "image/png")
    return ProductImage.objects.create(product=product, image=upload, position=position)


def make_upload(*, width: int = 800, height: int = 1000, name: str = "photo.png", fmt: str = "PNG"):
    """A real, decodable image file, as a browser upload would send it."""
    import io

    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (width, height), "#c9a77a").save(buffer, format=fmt)
    return SimpleUploadedFile(name, buffer.getvalue(), f"image/{fmt.lower()}")
