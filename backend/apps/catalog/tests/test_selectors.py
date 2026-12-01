import pytest

from apps.catalog import selectors
from apps.catalog.enums import ProductStatus, VariantSize

from .factories import make_category, make_product, make_variant

pytestmark = pytest.mark.django_db


def test_only_active_products_are_listed():
    category = make_category()
    make_product(category=category, code="A-1", status=ProductStatus.ACTIVE)
    make_product(category=category, code="D-1", status=ProductStatus.DRAFT)
    make_product(category=category, code="R-1", status=ProductStatus.ARCHIVED)

    codes = [product.code for product in selectors.list_active_products()]

    assert codes == ["A-1"]


def test_products_in_inactive_categories_are_hidden():
    hidden = make_category(name="Hidden", is_active=False)
    make_product(category=hidden)

    assert selectors.list_active_products().count() == 0


def test_starting_price_is_the_cheapest_active_variant():
    product = make_product(category=make_category())
    make_variant(product=product, size=VariantSize.S, price_minor=900_000)
    make_variant(product=product, size=VariantSize.M, price_minor=800_000)
    make_variant(product=product, size=VariantSize.L, price_minor=100_000, is_active=False)

    listed = selectors.list_active_products().get()

    assert listed.starting_price_minor == 800_000


def test_category_tree_nests_children_under_parents():
    pret = make_category(name="Pret")
    make_category(name="Frocks", parent=pret)
    make_category(name="Kurtas", parent=pret)
    make_category(name="Unstitched")

    tree = selectors.get_category_tree()

    assert {node.category.name for node in tree} == {"Pret", "Unstitched"}
    pret_node = next(node for node in tree if node.category.name == "Pret")
    assert {child.category.name for child in pret_node.children} == {"Frocks", "Kurtas"}


def test_descendant_ids_include_nested_levels():
    root = make_category(name="Pret")
    child = make_category(name="Frocks", parent=root)
    grandchild = make_category(name="Party Frocks", parent=child)
    make_category(name="Other")

    ids = selectors.get_category_with_descendant_ids(slug="pret")

    assert set(ids) == {root.pk, child.pk, grandchild.pk}


def test_descendant_ids_for_unknown_slug_is_empty():
    assert selectors.get_category_with_descendant_ids(slug="missing") == []
