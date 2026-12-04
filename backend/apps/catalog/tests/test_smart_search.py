import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.catalog.tests.factories import make_category, make_product, make_variant

pytestmark = pytest.mark.django_db


@pytest.fixture
def shop():
    lehnga = make_category(name="Lehnga")
    frocks = make_category(name="Frocks")
    make_variant(product=make_product(category=lehnga, code="L-1", name="Rose Bridal Lehenga"))
    make_variant(
        product=make_product(category=frocks, code="F-1", name="Garden Frock", fabric="Lawn")
    )
    make_variant(
        product=make_product(category=frocks, code="F-2", name="Midnight Maxi", fabric="Silk")
    )


def names(query: str) -> list[str]:
    response = APIClient().get(reverse("api_v1:catalog:product-list"), {"q": query})
    return sorted(item["name"] for item in response.json()["results"])


def test_spelling_variants_of_a_word_find_the_same_pieces(shop):
    assert names("lehnga") == ["Rose Bridal Lehenga"]
    assert names("lehenga") == ["Rose Bridal Lehenga"]
    assert names("lengha") == ["Rose Bridal Lehenga"]


def test_related_words_are_treated_as_the_same_thing(shop):
    # "gown" is listed as another word for frock.
    assert "Garden Frock" in names("gown")


def test_a_small_typo_still_finds_the_piece(shop):
    assert names("froks") == ["Garden Frock", "Midnight Maxi"] or "Garden Frock" in names("froks")
    assert "Garden Frock" in names("garden frok")


def test_exact_matches_are_not_diluted_by_near_misses(shop):
    assert names("silk") == ["Midnight Maxi"]


def test_nonsense_finds_nothing(shop):
    assert names("zzzzqqqq") == []


def test_suggestions_offer_products_and_categories_while_typing(shop):
    response = APIClient().get(reverse("api_v1:catalog:product-suggest"), {"q": "lehn"})

    body = response.json()
    assert [p["name"] for p in body["products"]] == ["Rose Bridal Lehenga"]
    assert [c["name"] for c in body["categories"]] == ["Lehnga"]


def test_suggestions_wait_for_two_letters(shop):
    body = APIClient().get(reverse("api_v1:catalog:product-suggest"), {"q": "l"}).json()

    assert body == {"products": [], "categories": []}


def test_suggestions_never_show_draft_products(shop):
    make_product(
        category=make_category(name="Secret"), code="D-1", name="Hidden Lehenga", status="draft"
    )

    body = APIClient().get(reverse("api_v1:catalog:product-suggest"), {"q": "lehenga"}).json()

    assert [p["name"] for p in body["products"]] == ["Rose Bridal Lehenga"]
