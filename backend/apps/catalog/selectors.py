"""Read queries for the catalog. Public storefront only sees active products."""

from dataclasses import dataclass, field

from django.db.models import Count, Max, Min, Prefetch, Q, QuerySet

from . import search as product_search
from .enums import ProductStatus, VariantSize
from .models import Category, Product, ProductImage, ProductVariant


@dataclass
class CategoryNode:
    category: Category
    children: list["CategoryNode"] = field(default_factory=list)


def list_active_products() -> QuerySet[Product]:
    """Active products with their starting price, ready for list pages."""
    active_variants = ProductVariant.objects.filter(is_active=True)
    return (
        Product.objects.filter(status=ProductStatus.ACTIVE, category__is_active=True)
        .select_related("category")
        .prefetch_related(
            Prefetch("images", queryset=ProductImage.objects.order_by("position", "id")),
            Prefetch("variants", queryset=active_variants, to_attr="active_variants"),
        )
        .annotate(
            starting_price_minor=Min("variants__price_minor", filter=Q(variants__is_active=True))
        )
        # Aggregation drops Meta.ordering, so set a stable order for consistent pagination.
        .order_by("-created_at", "-id")
    )


def get_active_product_by_slug(*, slug: str) -> Product | None:
    return list_active_products().filter(slug=slug).first()


def get_purchasable_variant(*, variant_id: int) -> ProductVariant | None:
    """A variant a customer can buy: the variant and its product are both live."""
    return (
        ProductVariant.objects.select_related("product")
        .filter(
            pk=variant_id,
            is_active=True,
            product__status=ProductStatus.ACTIVE,
            product__deleted_at__isnull=True,
        )
        .first()
    )


def get_product_slug_for_variant(*, variant_id: int) -> str | None:
    return (
        ProductVariant.objects.filter(pk=variant_id).values_list("product__slug", flat=True).first()
    )


def get_active_product_by_public_id(*, public_id) -> Product | None:
    return list_active_products().filter(public_id=public_id).first()


def get_category_tree() -> list[CategoryNode]:
    """Active categories as a nested tree, built from one query."""
    categories = list(Category.objects.filter(is_active=True))
    nodes = {category.pk: CategoryNode(category) for category in categories}
    roots: list[CategoryNode] = []
    for category in categories:
        node = nodes[category.pk]
        parent_node = nodes.get(category.parent_id)
        (parent_node.children if parent_node else roots).append(node)
    return roots


def get_category_with_descendant_ids(*, slug: str) -> list[int]:
    """Id of the category with this slug plus every category beneath it (empty if unknown)."""
    nodes = {category.pk: category for category in Category.objects.filter(is_active=True)}
    start = next((c for c in nodes.values() if c.slug == slug), None)
    if start is None:
        return []
    found = [start.pk]
    frontier = [start.pk]
    while frontier:
        frontier = [c.pk for c in nodes.values() if c.parent_id in frontier]
        found.extend(frontier)
    return found


def search_products(queryset: QuerySet, text: str) -> QuerySet:
    """Kept here so callers have one place to import search from; the rules live in search.py."""
    return product_search.search_products(queryset, text)


def suggest_categories(text: str, limit: int = 3) -> list[Category]:
    """Active categories whose name contains the typed word or one of its synonyms."""
    query = Q()
    for word in product_search.expand_term(text.split()[0] if text.split() else ""):
        query |= Q(name__icontains=word)
    return list(Category.objects.filter(query, is_active=True)[:limit]) if query else []


def get_filter_facets(*, category_slug: str | None = None, search: str = "") -> dict:
    """What a shopper can filter by in this part of the shop: sizes, price range and fabrics.

    Only live products and sizes are counted, so a filter option never leads to an empty page.
    """
    products = Product.objects.filter(status=ProductStatus.ACTIVE, category__is_active=True)
    if category_slug:
        products = products.filter(
            category_id__in=get_category_with_descendant_ids(slug=category_slug)
        )
    if search.strip():
        products = search_products(products, search)
    variants = ProductVariant.objects.filter(is_active=True, product__in=products)

    size_counts = dict(variants.values_list("size").annotate(count=Count("product", distinct=True)))
    sizes = [
        {"value": value, "label": label, "count": size_counts[value]}
        for value, label in VariantSize.choices
        if value in size_counts
    ]
    prices = variants.aggregate(minimum=Min("price_minor"), maximum=Max("price_minor"))
    fabrics = list(
        products.exclude(fabric="")
        .values("fabric")
        .annotate(count=Count("id"))
        .order_by("-count", "fabric")
        .values("fabric", "count")
    )
    return {
        "sizes": sizes,
        "price": {"min_minor": prices["minimum"], "max_minor": prices["maximum"]},
        "fabrics": [{"value": row["fabric"], "count": row["count"]} for row in fabrics],
        "product_count": products.count(),
    }
