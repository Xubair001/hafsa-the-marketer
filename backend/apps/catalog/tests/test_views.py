import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from rest_framework.test import APIClient

from apps.catalog.enums import ProductStatus, VariantSize

from .factories import make_category, make_image, make_product, make_variant

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


def _codes(response) -> list[str]:
    return [item["code"] for item in response.json()["results"]]


def test_product_list_returns_cards_with_price_and_images(api_client, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    product = make_product(category=make_category(), code="NP-885", name="Silk Frock")
    make_variant(product=product, size=VariantSize.S, price_minor=995_000)
    make_variant(
        product=product, size=VariantSize.M, price_minor=995_000, compare_at_price_minor=1_200_000
    )
    make_image(product=product, position=0)
    make_image(product=product, position=1)

    response = api_client.get(reverse("api_v1:catalog:product-list"))

    card = response.json()["results"][0]
    assert response.status_code == 200
    assert card["starting_price_minor"] == 995_000
    assert card["compare_at_price_minor"] == 1_200_000
    assert card["sizes"] == ["S", "M"]
    assert card["cover_image"].startswith("http")
    assert card["updated_at"]  # the sitemap tells search engines when a product last changed
    assert card["hover_image"] != card["cover_image"]


def test_filter_by_category_includes_sub_categories(api_client):
    pret = make_category(name="Pret")
    frocks = make_category(name="Frocks", parent=pret)
    make_product(category=frocks, code="F-1")
    make_product(category=make_category(name="Unstitched"), code="U-1")

    response = api_client.get(reverse("api_v1:catalog:product-list"), {"category": "pret"})

    assert _codes(response) == ["F-1"]


def test_filter_by_size_and_price(api_client):
    category = make_category()
    small = make_product(category=category, code="S-1")
    make_variant(product=small, size=VariantSize.S, price_minor=500_000)
    large = make_product(category=category, code="L-1")
    make_variant(product=large, size=VariantSize.XL, price_minor=2_000_000)

    by_size = api_client.get(reverse("api_v1:catalog:product-list"), {"size": "XL"})
    by_price = api_client.get(reverse("api_v1:catalog:product-list"), {"max_price": 600_000})

    assert _codes(by_size) == ["L-1"]
    assert _codes(by_price) == ["S-1"]


def test_search_matches_code_and_name(api_client):
    category = make_category()
    make_product(category=category, code="NP-885", name="Silk Frock")
    make_product(category=category, code="NE-310", name="Embroidered Kurta")

    response = api_client.get(reverse("api_v1:catalog:product-list"), {"q": "kurta"})

    assert _codes(response) == ["NE-310"]


def test_sort_by_price_ascending(api_client):
    category = make_category()
    for code, price in (("P-2", 2_000_000), ("P-1", 1_000_000), ("P-3", 3_000_000)):
        make_variant(product=make_product(category=category, code=code), price_minor=price)

    response = api_client.get(reverse("api_v1:catalog:product-list"), {"ordering": "price"})

    assert _codes(response) == ["P-1", "P-2", "P-3"]


def test_product_list_does_not_query_per_product(api_client):
    category = make_category()
    for number in range(8):
        product = make_product(category=category, code=f"Q-{number}")
        make_variant(product=product)

    with CaptureQueriesContext(connection) as queries:
        api_client.get(reverse("api_v1:catalog:product-list"))

    assert len(queries) <= 5


def test_product_detail_includes_variants_and_hides_drafts(api_client):
    category = make_category()
    live = make_product(category=category, code="NP-1", slug="np-1")
    make_variant(product=live, size=VariantSize.M)
    make_product(category=category, code="NP-2", slug="np-2", status=ProductStatus.DRAFT)

    detail = api_client.get(reverse("api_v1:catalog:product-detail", args=["np-1"]))
    draft = api_client.get(reverse("api_v1:catalog:product-detail", args=["np-2"]))

    assert detail.status_code == 200
    assert detail.json()["variants"][0]["size"] == "M"
    assert draft.status_code == 404


def test_category_tree_endpoint(api_client):
    pret = make_category(name="Pret")
    make_category(name="Frocks", parent=pret)

    response = api_client.get(reverse("api_v1:catalog:category-tree"))

    tree = response.json()
    assert tree[0]["slug"] == "pret"
    assert tree[0]["children"][0]["slug"] == "frocks"


def test_product_detail_reports_stock_status_per_size(api_client):
    from apps.inventory.tests.factories import make_location, stock_up

    location = make_location()
    product = make_product(category=make_category(), code="ST-1", slug="st-1")
    plenty = make_variant(product=product, size=VariantSize.S)
    few = make_variant(product=product, size=VariantSize.M)
    none = make_variant(product=product, size=VariantSize.L)
    stock_up(variant=plenty, location=location, quantity=25)
    stock_up(variant=few, location=location, quantity=2)

    response = api_client.get(reverse("api_v1:catalog:product-detail", args=["st-1"]))

    by_size = {item["size"]: item for item in response.json()["variants"]}
    assert by_size["S"]["stock_status"] == "in_stock"
    assert by_size["S"]["max_quantity"] == 10  # capped: exact stock is not exposed
    assert by_size["M"]["stock_status"] == "low_stock"
    assert by_size["M"]["max_quantity"] == 2
    assert by_size["L"]["stock_status"] == "out_of_stock"
    assert none.pk == by_size["L"]["id"]
