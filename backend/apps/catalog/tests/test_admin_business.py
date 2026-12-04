"""What a shop owner does all day: sales, price changes, moving and removing products."""

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.enums import ProductStatus
from apps.catalog.models import Category, Product, ProductVariant
from apps.catalog.tests.factories import make_category, make_image, make_product, make_variant

pytestmark = pytest.mark.django_db


@pytest.fixture
def client() -> APIClient:
    api = APIClient()
    api.force_authenticate(make_user(email="owner@example.com", is_staff=True, staff_role="owner"))
    return api


@pytest.fixture
def frocks():
    category = make_category(name="Frocks")
    first = make_product(category=category, code="B-1", name="Rose Frock")
    second = make_product(category=category, code="B-2", name="Lily Frock")
    for product in (first, second):
        make_variant(product=product, size="M", price_minor=1_000_000)
        make_variant(product=product, size="L", price_minor=1_250_000)
    return category, first, second


def _bulk(client, ids, action, **extra):
    return client.post(
        reverse("api_v1:admin:product-bulk"), {"ids": ids, "action": action, **extra}, format="json"
    )


def _prices(product):
    return sorted(
        (v.size, v.price_minor, v.compare_at_price_minor)
        for v in ProductVariant.objects.filter(product=product)
    )


def test_a_sale_takes_a_percentage_off_and_keeps_the_original_crossed_out(client, frocks):
    _, first, second = frocks

    response = _bulk(client, [first.pk], "start_sale", percent=20)

    assert response.json()["changed"] == 1
    assert _prices(first) == [("L", 1_000_000, 1_250_000), ("M", 800_000, 1_000_000)]
    assert _prices(second) == [("L", 1_250_000, None), ("M", 1_000_000, None)]


def test_running_a_sale_twice_never_stacks_the_discount(client, frocks):
    _, first, _ = frocks
    _bulk(client, [first.pk], "start_sale", percent=20)

    _bulk(client, [first.pk], "start_sale", percent=50)

    assert _prices(first) == [("L", 625_000, 1_250_000), ("M", 500_000, 1_000_000)]


def test_ending_a_sale_restores_the_original_prices(client, frocks):
    _, first, _ = frocks
    _bulk(client, [first.pk], "start_sale", percent=30)

    _bulk(client, [first.pk], "end_sale")

    assert _prices(first) == [("L", 1_250_000, None), ("M", 1_000_000, None)]


def test_sale_prices_land_on_whole_rupees(client):
    product = make_product(category=make_category(), code="R-1")
    make_variant(product=product, size="M", price_minor=1_234_500)  # Rs. 12,345

    _bulk(client, [product.pk], "start_sale", percent=15)

    assert ProductVariant.objects.get(product=product).price_minor % 100 == 0


def test_a_price_change_moves_every_size_and_a_running_sale_with_it(client, frocks):
    _, first, second = frocks
    _bulk(client, [second.pk], "start_sale", percent=20)

    _bulk(client, [first.pk, second.pk], "change_price", percent=10)

    assert _prices(first) == [("L", 1_375_000, None), ("M", 1_100_000, None)]
    assert _prices(second) == [("L", 1_100_000, 1_375_000), ("M", 880_000, 1_100_000)]


def test_bad_sale_or_price_values_are_refused(client, frocks):
    _, first, _ = frocks

    assert _bulk(client, [first.pk], "start_sale", percent=95).status_code == 400
    assert _bulk(client, [first.pk], "start_sale").status_code == 400
    assert _bulk(client, [first.pk], "change_price", percent=0).status_code == 400
    assert _bulk(client, [first.pk], "move").status_code == 400


def test_products_can_be_moved_to_another_category(client, frocks):
    _, first, second = frocks
    target = make_category(name="Luxury")

    result = _bulk(client, [first.pk, second.pk], "move", category=target.pk).json()

    assert result["changed"] == 2
    assert Product.objects.filter(category=target).count() == 2


def test_a_half_finished_product_is_not_published_by_accident(client, frocks):
    category, first, _ = frocks
    draft = make_product(category=category, code="D-1", name="Unfinished", status="draft")
    # No sizes or photos yet, so it cannot go live.

    result = _bulk(client, [draft.pk], "publish").json()

    assert result["changed"] == 0
    assert result["skipped"][0]["name"] == "Unfinished"
    draft.refresh_from_db()
    assert draft.status == ProductStatus.DRAFT


def test_a_ready_product_can_be_published_and_hidden_in_bulk(client, frocks):
    _, first, _ = frocks
    make_image(product=first)
    first.status = ProductStatus.DRAFT
    first.save(update_fields=["status"])

    assert _bulk(client, [first.pk], "publish").json()["changed"] == 1
    first.refresh_from_db()
    assert first.status == ProductStatus.ACTIVE
    assert _bulk(client, [first.pk], "hide").json()["changed"] == 1
    first.refresh_from_db()
    assert first.status == ProductStatus.ARCHIVED


def test_deleting_products_removes_them_and_frees_their_code(client, frocks):
    _, first, second = frocks

    result = _bulk(client, [first.pk, second.pk], "delete").json()

    assert result["changed"] == 2
    assert Product.objects.count() == 0
    # The owner can use the same code again for a new product.
    reuse = make_product(category=make_category(name="New"), code="B-1")
    assert reuse.pk


def test_a_product_with_a_past_order_can_still_be_deleted(client, frocks):
    from apps.inventory.tests.factories import make_location, stock_up
    from apps.orders.tests.factories import fill_cart, place

    _, first, _ = frocks
    variant = first.variants.first()
    stock_up(variant=variant, location=make_location(), quantity=3)
    order = place(fill_cart(lines=[(variant, 1)]))

    assert _bulk(client, [first.pk], "delete").json()["changed"] == 1
    order.refresh_from_db()
    assert order.items.first().product_name == "Rose Frock"


def test_the_single_product_delete_endpoint_works(client, frocks):
    _, first, _ = frocks

    response = client.delete(reverse("api_v1:admin:product-detail", args=[first.pk]))

    assert response.status_code == 204
    assert not Product.objects.filter(pk=first.pk).exists()


def test_featuring_products_in_bulk(client, frocks):
    _, first, second = frocks

    assert _bulk(client, [first.pk, second.pk], "feature").json()["changed"] == 2
    assert _bulk(client, [first.pk, second.pk], "feature").json()["changed"] == 0
    assert Product.objects.filter(is_featured=True).count() == 2


def test_a_duplicate_is_a_draft_with_the_same_sizes_and_prices(client, frocks):
    _, first, _ = frocks

    response = client.post(reverse("api_v1:admin:product-duplicate", args=[first.pk]))

    assert response.status_code == 201
    copy = Product.objects.get(pk=response.json()["id"])
    assert copy.status == ProductStatus.DRAFT
    assert copy.code == "B-1-COPY" and copy.name == "Rose Frock (copy)"
    assert _prices(copy) == _prices(first)
    again = client.post(reverse("api_v1:admin:product-duplicate", args=[first.pk]))
    assert again.json()["code"] == "B-1-COPY2"


def test_an_empty_category_can_be_deleted_but_a_used_one_cannot(client, frocks):
    category, _, _ = frocks
    empty = make_category(name="Empty")

    gone = client.delete(reverse("api_v1:admin:category-detail", args=[empty.pk]))
    blocked = client.delete(reverse("api_v1:admin:category-detail", args=[category.pk]))

    assert gone.status_code == 204
    assert not Category.objects.filter(pk=empty.pk).exists()
    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "category_not_empty"
    assert Category.objects.filter(pk=category.pk).exists()


def test_a_category_with_sub_categories_cannot_be_deleted(client):
    parent = make_category(name="Pret")
    make_category(name="Frocks", parent=parent)

    response = client.delete(reverse("api_v1:admin:category-detail", args=[parent.pk]))

    assert response.status_code == 409


def test_these_actions_are_staff_only(frocks):
    _, first, _ = frocks
    visitor = APIClient()

    assert visitor.post(reverse("api_v1:admin:product-bulk"), {}, format="json").status_code in (
        401,
        403,
    )
    assert visitor.post(reverse("api_v1:admin:product-duplicate", args=[first.pk])).status_code in (
        401,
        403,
    )
