import uuid

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user

from .factories import make_stocked_variant

pytestmark = pytest.mark.django_db

PASSWORD = "Str0ng-Passw0rd!"

CHECKOUT_BODY = {
    "email": "buyer@example.com",
    "phone_number": "+923001234567",
    "recipient_name": "Hafsa Buyer",
    "line_1": "12 Garden Road",
    "city": "Faisalabad",
    "payment_method": "cod",
}


@pytest.fixture
def api_client() -> APIClient:
    """A signed-in customer: only customers with an account can buy."""
    client = APIClient()
    client.force_authenticate(make_user(email="buyer-account@example.com", password=PASSWORD))
    return client


def _add_to_bag(client: APIClient, variant, quantity: int = 1):
    return client.post(
        reverse("api_v1:cart:item-list"),
        {"variant_id": variant.pk, "quantity": quantity},
        format="json",
    )


def _checkout(client: APIClient, **overrides):
    return client.post(
        reverse("api_v1:orders:list-create"), {**CHECKOUT_BODY, **overrides}, format="json"
    )


def test_a_customer_can_check_out_and_view_their_confirmation(api_client):
    variant = make_stocked_variant(code="A-1", price_minor=1_200_000)
    _add_to_bag(api_client, variant, 2)

    created = _checkout(api_client)

    assert created.status_code == 201
    order = created.json()
    assert order["total_minor"] == 2_400_000
    assert order["payment_method_label"] == "Cash on delivery"
    assert order["items"][0]["product_name"] == "Frock A-1"

    fetched = APIClient().get(reverse("api_v1:orders:detail", args=[order["public_id"]]))
    assert fetched.status_code == 200
    assert fetched.json()["number"] == order["number"]


def test_a_visitor_who_is_not_signed_in_cannot_place_an_order():
    response = _checkout(APIClient())

    assert response.status_code == 403
    assert "sign in" in response.json()["error"]["message"].lower()


def test_confirmation_does_not_leak_contact_details(api_client):
    variant = make_stocked_variant(code="A-1")
    _add_to_bag(api_client, variant)

    body = _checkout(api_client).content.decode()

    assert "buyer@example.com" not in body
    assert "+923001234567" not in body
    assert "12 Garden Road" not in body


def test_bag_is_empty_after_checkout(api_client):
    variant = make_stocked_variant(code="A-1")
    _add_to_bag(api_client, variant)
    _checkout(api_client)

    assert api_client.get(reverse("api_v1:cart:detail")).json()["item_count"] == 0


def test_checkout_with_an_empty_bag_is_refused(api_client):
    response = _checkout(api_client)

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "empty_cart"


def test_invalid_details_are_reported_per_field(api_client):
    variant = make_stocked_variant(code="A-1")
    _add_to_bag(api_client, variant)

    response = _checkout(api_client, email="not-an-email", phone_number="abc")

    assert response.status_code == 400
    details = response.json()["error"]["details"]
    assert "email" in details and "phone_number" in details


def test_unknown_order_returns_not_found(api_client):
    response = api_client.get(reverse("api_v1:orders:detail", args=[uuid.uuid4()]))

    assert response.status_code == 404


def test_signed_in_customer_sees_only_their_own_orders(api_client):
    me = make_user(email="me@example.com", password=PASSWORD)
    other_client = APIClient()
    other_client.force_authenticate(make_user(email="other@example.com", password=PASSWORD))
    other_variant = make_stocked_variant(code="O-1")
    _add_to_bag(other_client, other_variant)
    _checkout(other_client)

    variant = make_stocked_variant(code="A-1")
    api_client.force_authenticate(me)
    _add_to_bag(api_client, variant)
    _checkout(api_client)

    response = api_client.get(reverse("api_v1:orders:list-create"))

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["item_count"] == 1


def test_order_list_requires_sign_in():
    assert APIClient().get(reverse("api_v1:orders:list-create")).status_code in (401, 403)


def test_card_payment_is_refused_with_a_clear_code(api_client):
    variant = make_stocked_variant(code="A-1")
    _add_to_bag(api_client, variant)

    response = _checkout(api_client, payment_method="card")

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "payment_method_not_allowed"


def test_the_invoice_shows_the_full_address_but_never_the_phone_or_email(db):
    from apps.orders.tests.factories import fill_cart, make_stocked_variant, place

    order = place(fill_cart(lines=[(make_stocked_variant(code="A-1"), 1)]))

    response = APIClient().get(f"/api/v1/orders/{order.public_id}/invoice/")

    body = response.json()
    assert response.status_code == 200
    assert body["delivery_address"]["line_1"] == "12 Garden Road"
    assert "email" not in body and "phone_number" not in body
