"""Fills a local database with demo categories, products, stock and real demo photos.

Development only: it refuses to run when DEBUG is off. Safe to run repeatedly.
"""

import random
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from apps.catalog.enums import ProductStatus, VariantSize
from apps.catalog.models import Category, Product, ProductImage, ProductVariant
from apps.coupons.enums import CouponKind
from apps.coupons.models import Coupon
from apps.inventory import services as inventory_services
from apps.inventory.models import Location, StockLevel

CATEGORY_TREE = {
    "Unstitched": [],
    "Pret": ["Frocks", "Kurtas", "Co-ords"],
    "Luxury Pret": ["Lehnga", "Sharara", "Bridal"],
    "Daily Wear": [],
}

PRODUCT_NAMES = [
    "Aleena",
    "Bushra",
    "Cyra",
    "Dua",
    "Eman",
    "Falak",
    "Ghazal",
    "Hira",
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
DEMO_COUPON_CODE = "WELCOME10"
RESTOCK_LEVEL = 6
# One demo piece always has a size that is sold out, so that state can be seen and tested.
SOLD_OUT_DEMO_CODE = "NP-900"
SOLD_OUT_DEMO_SIZE = VariantSize.L
PHOTO_DIR = Path(__file__).resolve().parents[2] / "demo_photos"
PRODUCTS_PER_TOP_CATEGORY = 30  # three pages of 12 in the shop


EVERYDAY_CATEGORIES = {"Unstitched", "Daily Wear", "Kurtas"}


def _photo_kind(*names: str) -> str:
    """Everyday photos for plain wear; occasion photos (lehnga, frocks and the like) otherwise."""
    return "everyday" if any(name in EVERYDAY_CATEGORIES for name in names) else "occasion"


def _photos(kind: str) -> list[Path]:
    return sorted(PHOTO_DIR.glob(f"{kind}-*.jpg"))


class Command(BaseCommand):
    help = "Seed demo categories, products, stock and demo photos (development only)."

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
            Coupon.objects.get_or_create(
                code=DEMO_COUPON_CODE,
                defaults={
                    "description": "Demo: 10% off",
                    "kind": CouponKind.PERCENT,
                    "value": 10,
                },
            )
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
            pool = _photos(_photo_kind(top_name))
            source = pool[(order * 3) % len(pool)]
            top.image.save(f"{top.slug}.jpg", ContentFile(source.read_bytes()))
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
        top_names = list(CATEGORY_TREE)
        for top_name in top_names:
            leaves = [category for name, category in holders if name == top_name]
            for number in range(PRODUCTS_PER_TOP_CATEGORY):
                category = leaves[number % len(leaves)]
                code = f"{CODE_PREFIX[top_name]}-{100 + number}"
                piece = number + top_names.index(top_name) * PRODUCTS_PER_TOP_CATEGORY
                kind_label = category.name.rstrip("s")
                product = Product.all_objects.filter(code=code).first()
                if product is None:
                    product = Product.objects.create(
                        code=code,
                        name=f"{PRODUCT_NAMES[piece % len(PRODUCT_NAMES)]} {kind_label}",
                        slug=slugify(code),
                        category=category,
                        description=(
                            "Hand-finished with delicate embroidery. "
                            "Colour may vary slightly from the photo."
                        ),
                        fabric=generator.choice(FABRICS),
                        care_instructions="Dry clean only. Do not bleach. Dry in shade.",
                        status=ProductStatus.ACTIVE,
                        is_featured=number % 5 == 0,
                    )
                    self._add_variants(
                        generator, product, location, unstitched=top_name == "Unstitched"
                    )
                    created += 1
                self._set_photos(product, _photo_kind(category.name, top_name), piece)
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
        self._set_photos(product, "occasion", 5)
        return 1

    def _set_photos(self, product: Product, kind: str, index: int) -> None:
        """Gives the product two demo photos (replacing any it had), chosen by its position."""
        pool = _photos(kind)
        product.images.all().delete()
        for position in range(2):
            source = pool[(index * 2 + position) % len(pool)]
            image = ProductImage(
                product=product, position=position, alt_text=f"{product.name}, view {position + 1}"
            )
            image.image.save(
                f"{product.slug}-{position}.jpg", ContentFile(source.read_bytes()), save=True
            )
