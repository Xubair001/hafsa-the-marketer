"""Bring a whole catalogue in from a spreadsheet saved as CSV.

One row is one size of one product. Everything is checked first; if any row has a problem nothing
is saved, so the owner fixes the file and tries again instead of ending up with half a catalogue.
"""

import csv
import io
import re
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation

from django.db import transaction

from apps.inventory import selectors as inventory_selectors
from apps.inventory import services as inventory_services
from apps.inventory.enums import MovementReason

from . import services
from .enums import ProductStatus, VariantSize
from .exceptions import InvalidCatalogDataError
from .image_processing import InvalidImageError
from .models import Category, Product, ProductVariant

MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ROWS = 2000

TEMPLATE_HEADER = [
    "code",
    "name",
    "category",
    "size",
    "price",
    "original_price",
    "stock",
    "fabric",
    "description",
    "status",
    "sku",
]
TEMPLATE_EXAMPLES = [
    [
        "NP-101",
        "Rose Garden Frock",
        "Frocks",
        "S",
        "12500",
        "",
        "5",
        "Lawn",
        "Soft printed lawn.",
        "draft",
        "",
    ],
    ["NP-101", "Rose Garden Frock", "Frocks", "M", "12500", "", "8", "", "", "", ""],
]


@dataclass
class RowError:
    row: int
    message: str


@dataclass
class PlannedProduct:
    code: str
    fields: dict = field(default_factory=dict)
    category: Category | None = None
    existing: Product | None = None
    rows: list[int] = field(default_factory=list)
    category_named: bool = False  # a category was written, even if it did not match


@dataclass
class PlannedSize:
    code: str
    size: str
    sku: str
    price_minor: int | None
    compare_at_minor: int | None
    stock: int | None
    row: int


@dataclass
class ImportPlan:
    products: dict[str, PlannedProduct] = field(default_factory=dict)
    sizes: list[PlannedSize] = field(default_factory=list)
    errors: list[RowError] = field(default_factory=list)


def template_csv() -> str:
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(TEMPLATE_HEADER)
    writer.writerows(TEMPLATE_EXAMPLES)
    return out.getvalue()


def _read_rows(content: bytes) -> list[dict[str, str]]:
    if len(content) > MAX_FILE_BYTES:
        raise InvalidCatalogDataError("That file is too large. Split it into smaller files.")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise InvalidCatalogDataError(
            "The file is not readable. In your spreadsheet choose Save as, then CSV (UTF-8)."
        ) from error
    sample = text[:2048]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
    except csv.Error:
        dialect = csv.excel
    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    if not reader.fieldnames:
        raise InvalidCatalogDataError("The file is empty.")
    reader.fieldnames = [
        (name or "").strip().lower().replace(" ", "_") for name in reader.fieldnames
    ]
    missing = {"code", "size"} - set(reader.fieldnames)
    if missing:
        raise InvalidCatalogDataError(
            f"The file needs a '{sorted(missing)[0]}' column. "
            "Download the template to see the layout."
        )
    rows = []
    for raw in reader:
        row = {key: (value or "").strip() for key, value in raw.items() if key}
        if any(row.values()):
            rows.append(row)
    if len(rows) > MAX_ROWS:
        raise InvalidCatalogDataError(
            f"Too many rows ({len(rows)}). Send at most {MAX_ROWS} at a time."
        )
    return rows


def _parse_size(value: str) -> str | None:
    wanted = value.strip().lower().replace("-", " ")
    for size in VariantSize:
        if wanted in (size.value.lower(), size.label.lower()):
            return size.value
    return None


def _parse_money(value: str) -> int | None:
    cleaned = re.sub(r"(?i)rs\.?|pkr|,|\s", "", value)
    try:
        amount = Decimal(cleaned)
    except InvalidOperation:
        return None
    if amount <= 0:
        return None
    return int((amount * 100).to_integral_value())


def _parse_stock(value: str) -> int | None:
    return int(value) if value.isdigit() else None


def _category_lookup() -> dict[str, Category]:
    lookup: dict[str, Category] = {}
    for category in Category.objects.all():
        lookup[category.slug.lower()] = category
        lookup[category.name.lower()] = category
    return lookup


def build_plan(content: bytes) -> ImportPlan:
    rows = _read_rows(content)
    plan = ImportPlan()
    categories = _category_lookup()
    seen_sizes: set[tuple[str, str]] = set()

    for index, row in enumerate(rows, start=2):  # row 1 is the header

        def fail(message: str, row_number: int = index) -> None:
            plan.errors.append(RowError(row_number, message))

        code = row.get("code", "")
        if not code:
            fail("The code is empty.")
            continue
        product = plan.products.get(code.lower())
        if product is None:
            existing = Product.objects.filter(code__iexact=code).first()
            product = PlannedProduct(code=existing.code if existing else code, existing=existing)
            plan.products[code.lower()] = product
        product.rows.append(index)

        for column in ("name", "fabric", "description"):
            value = row.get(column, "")
            if value:
                if product.fields.get(column) not in (None, value):
                    fail(f"{code}: the {column} differs between rows of the same product.")
                product.fields.setdefault(column, value)
        status = row.get("status", "").lower()
        if status:
            if status not in ProductStatus.values:
                fail(f"Status '{status}' is not valid. Use draft, active or archived.")
            else:
                product.fields["status"] = status
        category_text = row.get("category", "")
        if category_text:
            product.category_named = True
            category = categories.get(category_text.lower())
            if category is None:
                fail(
                    f"There is no category called '{category_text}'. Add it first under Categories."
                )
            else:
                product.category = category

        size = _parse_size(row.get("size", ""))
        if size is None:
            fail(
                f"'{row.get('size', '')}' is not a size we know. "
                "Use XS, S, M, L, XL, XXL, Free size or Unstitched."
            )
            continue
        if (code.lower(), size) in seen_sizes:
            fail(f"{code} size {size} appears twice in the file.")
            continue
        seen_sizes.add((code.lower(), size))

        price = _parse_money(row["price"]) if row.get("price") else None
        if row.get("price") and price is None:
            fail(f"Price '{row['price']}' is not a valid amount.")
        compare = _parse_money(row["original_price"]) if row.get("original_price") else None
        if row.get("original_price") and compare is None:
            fail(f"Original price '{row['original_price']}' is not a valid amount.")
        if price is not None and compare is not None and compare <= price:
            fail("The original price must be higher than the selling price.")
        stock = None
        if row.get("stock"):
            stock = _parse_stock(row["stock"])
            if stock is None:
                fail(f"Stock '{row['stock']}' must be a whole number, zero or more.")

        sku = row.get("sku") or f"{product.code}-{size}"
        plan.sizes.append(PlannedSize(product.code, size, sku, price, compare, stock, index))

    _check_products(plan)
    _check_sizes(plan)
    return plan


def _check_products(plan: ImportPlan) -> None:
    for product in plan.products.values():
        first_row = product.rows[0]
        if product.existing is None:
            if not product.fields.get("name"):
                plan.errors.append(
                    RowError(first_row, f"{product.code} is new, so it needs a name.")
                )
            if product.category is None and not product.category_named:
                plan.errors.append(
                    RowError(first_row, f"{product.code} is new, so it needs a category.")
                )
            if product.fields.get("status") == ProductStatus.ACTIVE:
                plan.errors.append(
                    RowError(
                        first_row,
                        f"{product.code}: add photos first, then publish. Leave status as draft.",
                    )
                )
        elif (
            product.fields.get("status") == ProductStatus.ACTIVE
            and not product.existing.images.exists()
        ):
            plan.errors.append(
                RowError(first_row, f"{product.code} has no photos yet, so it cannot be published.")
            )


def _check_sizes(plan: ImportPlan) -> None:
    if inventory_selectors.get_default_location() is None:
        for size in plan.sizes:
            if size.stock is not None:
                plan.errors.append(
                    RowError(size.row, "No stock location is set up, so stock cannot be loaded.")
                )
    existing_skus = dict(
        ProductVariant.objects.filter(sku__in=[s.sku for s in plan.sizes]).values_list(
            "sku", "product__code"
        )
    )
    for size in plan.sizes:
        product = plan.products[size.code.lower()]
        variant = None
        if product.existing is not None:
            variant = product.existing.variants.filter(size=size.size).first()
        if variant is None:
            if size.price_minor is None:
                plan.errors.append(
                    RowError(size.row, f"{size.code} {size.size} is new, so it needs a price.")
                )
            owner = existing_skus.get(size.sku)
            if owner is not None:
                plan.errors.append(
                    RowError(size.row, f"The SKU {size.sku} is already used by {owner}.")
                )
        elif size.sku != variant.sku and size.sku in existing_skus:
            plan.errors.append(
                RowError(
                    size.row, f"The SKU {size.sku} is already used by {existing_skus[size.sku]}."
                )
            )
        if size.stock is not None and variant is not None:
            snapshot = inventory_selectors.get_stock_snapshots(variant_ids=[variant.pk]).get(
                variant.pk, {"on_hand": 0, "reserved": 0}
            )
            if size.stock < snapshot["reserved"]:
                plan.errors.append(
                    RowError(
                        size.row,
                        f"{size.sku}: {snapshot['reserved']} are held in open bags or orders, "
                        f"so stock cannot go below that.",
                    )
                )
    plan.errors.sort(key=lambda error: error.row)


@transaction.atomic
def apply_plan(plan: ImportPlan, *, actor) -> dict:
    """Write a plan that has no errors. Returns counts for the summary."""
    location = inventory_selectors.get_default_location()
    counts = {"products_created": 0, "products_updated": 0, "sizes_created": 0, "sizes_updated": 0}
    products: dict[str, Product] = {}

    for key, planned in plan.products.items():
        fields = dict(planned.fields)
        if planned.existing is None:
            name = fields.pop("name")
            product = services.create_product(
                code=planned.code, name=name, category=planned.category, **fields
            )
            counts["products_created"] += 1
        else:
            product = planned.existing
            if planned.category is not None:
                fields["category"] = planned.category
            if fields:
                services.update_product(product=product, **fields)
            counts["products_updated"] += 1
        products[key] = product

    for size in plan.sizes:
        product = products[size.code.lower()]
        variant = product.variants.filter(size=size.size).first()
        if variant is None:
            variant = services.create_variant(
                product=product,
                sku=size.sku,
                size=size.size,
                price_minor=size.price_minor,
                compare_at_price_minor=size.compare_at_minor,
            )
            counts["sizes_created"] += 1
        else:
            changes = {}
            if size.price_minor is not None:
                changes["price_minor"] = size.price_minor
                changes["compare_at_price_minor"] = size.compare_at_minor
            elif size.compare_at_minor is not None:
                changes["compare_at_price_minor"] = size.compare_at_minor
            if changes:
                services.update_variant(variant=variant, **changes)
            counts["sizes_updated"] += 1
        if size.stock is not None and location is not None:
            _set_stock(variant=variant, wanted=size.stock, location=location, actor=actor)
    return counts


def _set_stock(*, variant: ProductVariant, wanted: int, location, actor) -> None:
    snapshot = inventory_selectors.get_stock_snapshots(variant_ids=[variant.pk]).get(
        variant.pk, {"on_hand": 0, "reserved": 0}
    )
    difference = wanted - snapshot["on_hand"]
    if difference > 0:
        inventory_services.receive_stock(
            variant_id=variant.pk,
            location=location,
            quantity=difference,
            reason=MovementReason.RECEIVED,
            reference="CSV import",
            actor=actor,
        )
    elif difference < 0:
        inventory_services.remove_stock(
            variant_id=variant.pk,
            location=location,
            quantity=-difference,
            reason=MovementReason.ADJUSTMENT,
            reference="CSV import",
            actor=actor,
        )


def run_import(*, content: bytes, actor, dry_run: bool) -> dict:
    """Check the file and, unless this is a rehearsal or has problems, save it."""
    plan = build_plan(content)
    summary = {
        "dry_run": dry_run,
        "saved": False,
        "products": len(plan.products),
        "sizes": len(plan.sizes),
        "new_products": sum(1 for p in plan.products.values() if p.existing is None),
        "errors": [{"row": e.row, "message": e.message} for e in plan.errors],
    }
    if plan.errors or dry_run:
        return summary
    summary.update(apply_plan(plan, actor=actor))
    summary["saved"] = True
    return summary


# --- Photos matched by product code ------------------------------------------------------------

_SEQUENCE = re.compile(r"_(\d+)$")


def code_from_filename(name: str) -> str:
    """'NP-885.jpg' and 'NP-885_2.jpg' both belong to product NP-885."""
    stem = name.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    return _SEQUENCE.sub("", stem).strip()


def attach_photos(*, files) -> dict:
    """Attach each uploaded photo to the product named in its file name, in file-name order."""
    attached: dict[str, int] = {}
    unmatched: list[str] = []
    failed: list[str] = []
    for uploaded in sorted(files, key=lambda item: item.name):
        product = Product.objects.filter(code__iexact=code_from_filename(uploaded.name)).first()
        if product is None:
            unmatched.append(uploaded.name)
            continue
        try:
            services.add_product_image(product=product, uploaded_file=uploaded)
        except InvalidImageError:
            failed.append(uploaded.name)
            continue
        attached[product.code] = attached.get(product.code, 0) + 1
    return {
        "attached": sum(attached.values()),
        "products": len(attached),
        "unmatched": unmatched,
        "failed": failed,
    }
