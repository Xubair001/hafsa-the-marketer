"""Fills a local database with demo categories, products, stock and placeholder photos.

Development only: it refuses to run when DEBUG is off. Safe to run repeatedly.
"""

import io
import random
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify
from PIL import Image, ImageDraw, ImageFont

from apps.catalog.enums import ProductStatus, VariantSize
from apps.catalog.models import Category, Product, ProductImage, ProductVariant
from apps.inventory import services as inventory_services
from apps.inventory.models import Location, StockLevel

CATEGORY_TREE = {
    "Unstitched": [],
    "Pret": ["Frocks", "Kurtas", "Co-ords"],
    "Luxury Pret": ["Lehnga", "Sharara", "Bridal"],
    "Daily Wear": [],
}

PRODUCT_NAMES = [
    "Noor",
    "Zarmeen",
    "Mehr",
    "Sahar",
    "Anaya",
    "Dilnaz",
    "Rukh",
    "Gulnar",
    "Saba",
    "Amal",
    "Hoorain",
    "Zoya",
    "Inaya",
    "Mahnoor",
    "Alizeh",
    "Nimra",
    "Sania",
    "Fiza",
    "Laiba",
    "Kinza",
    "Rabia",
    "Esha",
    "Hania",
    "Aiza",
]
CODE_PREFIX = {"Unstitched": "NU", "Pret": "NP", "Luxury Pret": "NL", "Daily Wear": "NE"}
FABRICS = ["Chiffon", "Raw silk", "Organza", "Cotton net", "Lawn", "Jacquard"]
PRICE_STEPS_PKR = [8450, 11000, 12500, 14000, 16500, 18500, 22500]
PALETTES = [
    ("#ead9c0", "#c9a77a"),
    ("#f1e4d3", "#b98e6a"),
    ("#e8d7cd", "#a47c68"),
    ("#e5dfc9", "#9a9a74"),
    ("#efe0d9", "#c08f86"),
    ("#dfd5c4", "#8a7a63"),
]
RESTOCK_LEVEL = 6
# One demo piece always has a size that is sold out, so that state can be seen and tested.
SOLD_OUT_DEMO_CODE = "NP-900"
SOLD_OUT_DEMO_SIZE = VariantSize.L
FONT_PATH = Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf")


def _font(size: int) -> ImageFont.ImageFont:
    return (
        ImageFont.truetype(str(FONT_PATH), size) if FONT_PATH.exists() else ImageFont.load_default()
    )


def _placeholder_image(*, label: str, colors: tuple[str, str], size=(900, 1200)) -> ContentFile:
    """A soft cream-to-tone gradient with the product code. Obviously a placeholder."""
    width, height = size
    top, bottom = (Image.new("RGB", (1, 1), c).getpixel((0, 0)) for c in colors)
    image = Image.new("RGB", size)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / height
        draw.line(
            [(0, y), (width, y)],
            fill=tuple(int(top[i] + (bottom[i] - top[i]) * ratio) for i in range(3)),
        )
    draw.text((width / 2, height / 2), label, font=_font(96), fill="#2b2622", anchor="mm")
    draw.text(
        (width / 2, height / 2 + 90), "demo photo", font=_font(34), fill="#6f6458", anchor="mm"
    )
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=82)
    return ContentFile(buffer.getvalue())


class Command(BaseCommand):
    help = "Seed demo categories, products, stock and placeholder images (development only)."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--restock",
            action="store_true",
            help=f"Top every variant up to {RESTOCK_LEVEL} units (used before browser tests).",
        )

    def handle(self, *args, **options) -> None:
        if not settings.DEBUG:
            raise CommandError("Refusing to seed demo data while DEBUG is off.")
        if options["restock"]:
            self._restock()
            return
        generator = random.Random(2026)  # noqa: S311  (deterministic demo data, not security)
        with transaction.atomic():
            location = self._ensure_location()
            leaf_categories = self._create_categories()
            created = self._create_products(generator, leaf_categories, location)
        self.stdout.write(self.style.SUCCESS(f"Demo catalog ready: {created} new products."))

    def _restock(self) -> None:
        """Bring every variant up to RESTOCK_LEVEL. Only adds stock, never removes it."""
        location = self._ensure_location()
        topped_up = 0
        sold_out_sku = f"{SOLD_OUT_DEMO_CODE}-{SOLD_OUT_DEMO_SIZE}"
        for variant in ProductVariant.objects.exclude(sku=sold_out_sku):
            level = StockLevel.objects.filter(variant=variant, location=location).first()
            on_hand = level.quantity_on_hand if level else 0
            if on_hand < RESTOCK_LEVEL:
                inventory_services.receive_stock(
                    variant_id=variant.pk, location=location, quantity=RESTOCK_LEVEL - on_hand
                )
                topped_up += 1
        self.stdout.write(self.style.SUCCESS(f"Restocked {topped_up} variants."))

    def _ensure_location(self) -> Location:
        location, _ = Location.objects.get_or_create(
            name="Online Warehouse", defaults={"is_default": True}
        )
        return location

    def _create_categories(self) -> list[tuple[str, Category]]:
        """Returns (top-level name, category) for every category that holds products."""
        holders: list[tuple[str, Category]] = []
        for order, (top_name, children) in enumerate(CATEGORY_TREE.items()):
            top, _ = Category.objects.get_or_create(
                slug=slugify(top_name), defaults={"name": top_name, "sort_order": order}
            )
            if not top.image:
                top.image.save(
                    f"{top.slug}.jpg",
                    _placeholder_image(label=top_name, colors=PALETTES[order % len(PALETTES)]),
                )
            if not children:
                holders.append((top_name, top))
            for child_order, child_name in enumerate(children):
                child, _ = Category.objects.get_or_create(
                    slug=slugify(child_name),
                    defaults={"name": child_name, "parent": top, "sort_order": child_order},
                )
                holders.append((top_name, child))
        return holders

    def _create_products(self, generator, holders, location) -> int:
        created = 0
        for index, name in enumerate(PRODUCT_NAMES):
            top_name, category = holders[index % len(holders)]
            code = f"{CODE_PREFIX[top_name]}-{100 + index}"
            if Product.all_objects.filter(code=code).exists():
                continue
            product = Product.objects.create(
                code=code,
                name=f"{name} {category.name.rstrip('s')}",
                slug=slugify(code),
                category=category,
                description=(
                    "Hand-finished with delicate embroidery. "
                    "Colour may vary slightly from the photo."
                ),
                fabric=generator.choice(FABRICS),
                care_instructions="Dry clean only. Do not bleach. Dry in shade.",
                status=ProductStatus.ACTIVE,
                is_featured=index % 5 == 0,
            )
            self._add_variants(generator, product, location, unstitched=top_name == "Unstitched")
            self._add_images(product, index)
            created += 1
        return created + self._create_sold_out_demo(holders)

    def _add_variants(
        self, generator, product: Product, location: Location, *, unstitched: bool
    ) -> None:
        sizes = (
            [VariantSize.UNSTITCHED]
            if unstitched
            else [
                VariantSize.XS,
                VariantSize.S,
                VariantSize.M,
                VariantSize.L,
                VariantSize.XL,
            ]
        )
        price_minor = generator.choice(PRICE_STEPS_PKR) * 100
        on_sale = generator.random() < 0.2
        for size in sizes:
            variant = ProductVariant.objects.create(
                product=product,
                sku=f"{product.code}-{size}",
                size=size,
                price_minor=price_minor,
                compare_at_price_minor=int(price_minor * 1.25) if on_sale else None,
            )
            quantity = generator.randint(0, 6)  # zero leaves the size out of stock
            if quantity:
                inventory_services.receive_stock(
                    variant_id=variant.pk, location=location, quantity=quantity
                )

    def _create_sold_out_demo(self, holders) -> int:
        """A piece with sizes S and M in stock and size L sold out."""
        if Product.all_objects.filter(code=SOLD_OUT_DEMO_CODE).exists():
            return 0
        _, category = holders[1]
        product = Product.objects.create(
            code=SOLD_OUT_DEMO_CODE,
            name="Sunset Frock",
            slug=slugify(SOLD_OUT_DEMO_CODE),
            category=category,
            description="Hand-finished with delicate embroidery. Size L is currently sold out.",
            fabric="Chiffon",
            status=ProductStatus.ACTIVE,
        )
        location = self._ensure_location()
        for size in (VariantSize.S, VariantSize.M, SOLD_OUT_DEMO_SIZE):
            variant = ProductVariant.objects.create(
                product=product, sku=f"{product.code}-{size}", size=size, price_minor=1_450_000
            )
            if size != SOLD_OUT_DEMO_SIZE:
                inventory_services.receive_stock(
                    variant_id=variant.pk, location=location, quantity=RESTOCK_LEVEL
                )
        self._add_images(product, 5)
        return 1

    def _add_images(self, product: Product, index: int) -> None:
        colors = PALETTES[index % len(PALETTES)]
        for position, shade in enumerate((colors, colors[::-1])):
            image = ProductImage(
                product=product, position=position, alt_text=f"{product.name}, view {position + 1}"
            )
            image.image.save(
                f"{product.slug}-{position}.jpg",
                _placeholder_image(label=product.code, colors=shade),
                save=True,
            )
