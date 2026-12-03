import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory.tests.factories import make_location, stock_up

pytestmark = pytest.mark.django_db

PASSWORD = "Str0ng-Passw0rd!"


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def variant():
    variant = make_variant(product=make_product(category=make_category()), price_minor=1_000_000)
    stock_up(variant=variant, location=make_location(), quantity=4)
    return variant


def _add(client: APIClient, variant, quantity: int = 1):
    return client.post(
        reverse("api_v1:cart:item-list"),
        {"variant_id": variant.pk, "quantity": quantity},
        format="json",
    )


def test_new_visitor_has_an_empty_bag(api_client):
    response = api_client.get(reverse("api_v1:cart:detail"))

    assert response.status_code == 200
    assert response.json()["lines"] == []
    assert response.json()["subtotal_minor"] == 0


def test_looking_at_an_empty_bag_creates_no_session_or_cart(api_client):
    from apps.cart.models import Cart

    api_client.get(reverse("api_v1:cart:detail"))

    assert Cart.objects.count() == 0
    assert "sessionid" not in api_client.cookies


def test_guest_can_add_and_the_bag_remembers_it(api_client, variant):
    created = _add(api_client, variant, 2)

    assert created.status_code == 201
    bag = api_client.get(reverse("api_v1:cart:detail")).json()
    assert bag["item_count"] == 2
    assert bag["subtotal_minor"] == 2_000_000
    assert bag["lines"][0]["product_code"] == "NP-100"


def test_two_guests_have_separate_bags(variant):
    first, second = APIClient(), APIClient()
    _add(first, variant, 1)

    assert second.get(reverse("api_v1:cart:detail")).json()["item_count"] == 0


def test_over_stock_request_is_refused_with_a_clear_code(api_client, variant):
    response = _add(api_client, variant, 5)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "insufficient_stock"


def test_update_and_remove_a_line(api_client, variant):
    line_id = _add(api_client, variant).json()["lines"][0]["id"]

    updated = api_client.patch(
        reverse("api_v1:cart:item-detail", args=[line_id]), {"quantity": 3}, format="json"
    )
    assert updated.json()["item_count"] == 3

    removed = api_client.delete(reverse("api_v1:cart:item-detail", args=[line_id]))
    assert removed.json()["lines"] == []


def test_guest_bag_follows_the_customer_after_sign_in(api_client, variant):
    make_user(email="shopper@example.com", password=PASSWORD)
    _add(api_client, variant, 2)

    login = api_client.post(
        reverse("api_v1:accounts:login"),
        {"email": "shopper@example.com", "password": PASSWORD},
        format="json",
    )

    assert login.status_code == 200
    assert api_client.get(reverse("api_v1:cart:detail")).json()["item_count"] == 2


def test_guest_bag_follows_a_new_customer_after_sign_up(api_client, variant):
    _add(api_client, variant, 1)

    api_client.post(
        reverse("api_v1:accounts:register"),
        {"email": "newbie@example.com", "password": PASSWORD},
        format="json",
    )

    assert api_client.get(reverse("api_v1:cart:detail")).json()["item_count"] == 1


def test_a_coupon_code_can_be_applied_and_removed_from_the_bag(db):
    from apps.coupons.tests.factories import make_coupon
    from apps.orders.tests.factories import make_stocked_variant

    make_coupon(value=20)
    variant = make_stocked_variant(code="A-1", price_minor=1_000_000)
    client = APIClient()
    client.post("/api/v1/cart/items/", {"variant_id": variant.pk, "quantity": 1}, format="json")

    applied = client.post("/api/v1/cart/coupon/", {"code": "welcome10"}, format="json").json()
    assert (applied["coupon_code"], applied["discount_minor"], applied["total_minor"]) == (
        "WELCOME10",
        200_000,
        800_000,
    )

    removed = client.delete("/api/v1/cart/coupon/").json()
    assert (removed["coupon_code"], removed["discount_minor"], removed["total_minor"]) == (
        "",
        0,
        1_000_000,
    )


def test_a_wrong_code_is_refused_with_a_clear_message(db):
    from apps.orders.tests.factories import make_stocked_variant

    variant = make_stocked_variant(code="A-1")
    client = APIClient()
    client.post("/api/v1/cart/items/", {"variant_id": variant.pk, "quantity": 1}, format="json")

    response = client.post("/api/v1/cart/coupon/", {"code": "NOPE"}, format="json")

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "coupon_not_valid"
