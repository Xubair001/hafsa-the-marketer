import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.catalog.enums import ProductStatus, VariantSize
from apps.inventory.tests.factories import make_location, stock_up

from .factories import make_category, make_product, make_variant

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def location():
    return make_location()


def _codes(client, **params) -> list[str]:
    response = client.get(reverse("api_v1:catalog:product-list"), params)
    assert response.status_code == 200
    return [item["code"] for item in response.json()["results"]]


def test_every_search_word_must_match_somewhere(api_client):
    category = make_category(name="Pret")
    make_product(category=category, code="A-1", name="Silk Frock", fabric="Raw silk")
    make_product(category=category, code="B-1", name="Silk Kurta", fabric="Lawn")
    make_product(category=category, code="C-1", name="Cotton Frock", fabric="Lawn")

    assert _codes(api_client, q="silk frock") == ["A-1"]
    assert set(_codes(api_client, q="lawn")) == {"B-1", "C-1"}  # matches fabric
    assert _codes(api_client, q="lawn frock") == ["C-1"]  # words may match different fields


def test_search_also_matches_the_category_name(api_client):
    make_product(category=make_category(name="Bridal"), code="A-1", name="Rose Piece")
    make_product(
        category=make_category(name="Daily Wear", slug="daily"), code="B-1", name="Rose Piece 2"
    )

    assert _codes(api_client, q="bridal") == ["A-1"]


def test_percent_and_underscore_in_a_search_are_just_text(api_client):
    make_product(category=make_category(), code="A-1", name="Plain Frock")

    assert _codes(api_client, q="%") == []
    assert _codes(api_client, q="_") == []


def test_products_whose_name_contains_the_phrase_come_first(api_client):
    category = make_category()
    # The name match is created FIRST (older), so "newest first" alone would put it last.
    make_product(category=category, code="N-1", name="Silk Frock")
    make_product(
        category=category, code="D-1", name="Plain", description="a silk frock for parties"
    )

    assert _codes(api_client, q="silk frock") == ["N-1", "D-1"]
    assert _codes(api_client, q="silk frock", ordering="-newest") == ["D-1", "N-1"]


def test_a_chosen_sort_beats_relevance(api_client):
    category = make_category()
    cheap = make_product(category=category, code="D-1", name="Plain", description="silk frock")
    make_variant(product=cheap, price_minor=100_000)
    dear = make_product(category=category, code="N-1", name="Silk Frock")
    make_variant(product=dear, price_minor=900_000)

    assert _codes(api_client, q="silk frock", ordering="price") == ["D-1", "N-1"]


def test_in_stock_hides_pieces_with_nothing_to_buy(api_client, location):
    category = make_category()
    available = make_product(category=category, code="A-1")
    stock_up(variant=make_variant(product=available), location=location, quantity=2)
    make_variant(product=make_product(category=category, code="B-1"))  # no stock at all

    assert set(_codes(api_client)) == {"A-1", "B-1"}
    assert _codes(api_client, in_stock="true") == ["A-1"]


def test_size_and_in_stock_must_hold_for_the_same_size(api_client, location):
    category = make_category()
    product = make_product(category=category, code="A-1")
    stock_up(
        variant=make_variant(product=product, size=VariantSize.M), location=location, quantity=3
    )
    make_variant(product=product, size=VariantSize.L)  # L exists but is sold out

    assert _codes(api_client, size="L") == ["A-1"]
    assert _codes(api_client, size="L", in_stock="true") == []  # L is not in stock
    assert _codes(api_client, size="M", in_stock="true") == ["A-1"]


def test_several_sizes_match_any_of_them(api_client):
    category = make_category()
    small = make_product(category=category, code="S-1")
    make_variant(product=small, size=VariantSize.S)
    large = make_product(category=category, code="L-1")
    make_variant(product=large, size=VariantSize.XL)
    make_variant(product=make_product(category=category, code="M-1"), size=VariantSize.M)

    assert set(_codes(api_client, size=["S", "XL"])) == {"S-1", "L-1"}


def test_facets_list_only_sizes_that_exist_with_counts_and_the_price_range(api_client):
    category = make_category()
    a = make_product(category=category, code="A-1", fabric="Lawn")
    make_variant(product=a, size=VariantSize.S, price_minor=500_000)
    make_variant(product=a, size=VariantSize.M, price_minor=500_000)
    b = make_product(category=category, code="B-1", fabric="Lawn")
    make_variant(product=b, size=VariantSize.M, price_minor=1_500_000)
    draft = make_product(category=category, code="D-1", status=ProductStatus.DRAFT, fabric="Silk")
    make_variant(product=draft, size=VariantSize.XL, price_minor=9_900_000)

    facets = api_client.get(reverse("api_v1:catalog:product-facets")).json()

    assert facets["sizes"] == [
        {"value": "S", "label": "S", "count": 1},
        {"value": "M", "label": "M", "count": 2},
    ]
    assert facets["price"] == {"min_minor": 500_000, "max_minor": 1_500_000}
    assert facets["fabrics"] == [{"value": "Lawn", "count": 2}]  # the draft is not counted
    assert facets["product_count"] == 2


def test_facets_can_be_scoped_to_a_category_and_its_sub_categories(api_client):
    pret = make_category(name="Pret")
    frocks = make_category(name="Frocks", parent=pret)
    other = make_category(name="Unstitched")
    make_variant(product=make_product(category=frocks, code="F-1"), size=VariantSize.S)
    make_variant(product=make_product(category=other, code="U-1"), size=VariantSize.UNSTITCHED)

    facets = api_client.get(reverse("api_v1:catalog:product-facets"), {"category": "pret"}).json()

    assert [size["value"] for size in facets["sizes"]] == ["S"]
    assert facets["product_count"] == 1


def test_the_facets_address_is_not_mistaken_for_a_product(api_client):
    response = api_client.get("/api/v1/products/facets/")

    assert response.status_code == 200
    assert "sizes" in response.json()


def test_facets_follow_the_search_so_counts_match_the_results(api_client):
    category = make_category()
    frock = make_product(category=category, code="F-1", name="Silk Frock")
    make_variant(product=frock, size=VariantSize.S, price_minor=500_000)
    kurta = make_product(category=category, code="K-1", name="Lawn Kurta")
    make_variant(product=kurta, size=VariantSize.XL, price_minor=2_500_000)

    facets = api_client.get(reverse("api_v1:catalog:product-facets"), {"q": "frock"}).json()

    assert [size["value"] for size in facets["sizes"]] == ["S"]
    assert facets["price"] == {"min_minor": 500_000, "max_minor": 500_000}
    assert facets["product_count"] == 1
