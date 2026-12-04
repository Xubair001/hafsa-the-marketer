import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory.models import StockMovement

from .factories import make_location, stock_up

pytestmark = pytest.mark.django_db


@pytest.fixture
def staff():
    return make_user(email="staff@example.com", is_staff=True, staff_role="owner")


@pytest.fixture
def admin_client(staff) -> APIClient:
    client = APIClient()
    client.force_authenticate(staff)
    return client


@pytest.fixture
def variant():
    make_location()
    return make_variant(product=make_product(category=make_category()))


def _adjust(client, variant, **body):
    return client.post(
        reverse("api_v1:admin:variant-stock", args=[variant.pk]), body, format="json"
    )


def test_staff_can_add_stock_and_the_change_is_attributed_to_them(admin_client, variant, staff):
    response = _adjust(admin_client, variant, action="add", quantity=8, note="Supplier delivery")

    assert response.json() == {"on_hand": 8, "reserved": 0, "available": 8}
    movement = StockMovement.objects.get()
    assert (movement.created_by, movement.reference, movement.reason) == (
        staff,
        "Supplier delivery",
        "received",
    )


def test_staff_can_remove_damaged_stock(admin_client, variant):
    stock_up(variant=variant, location=make_location_once(), quantity=5)

    response = _adjust(admin_client, variant, action="remove", quantity=2, reason="damaged")

    assert response.json()["on_hand"] == 3


def make_location_once():
    from apps.inventory.models import Location

    return Location.objects.get()


def test_stock_that_is_reserved_cannot_be_removed(admin_client, variant):
    from apps.inventory import services

    stock_up(variant=variant, location=make_location_once(), quantity=2)
    services.reserve_stock(variant_id=variant.pk, quantity=2, reference="cart-1")

    response = _adjust(admin_client, variant, action="remove", quantity=1)

    assert response.status_code == 409


def test_a_reason_that_does_not_match_the_action_is_refused(admin_client, variant):
    response = _adjust(admin_client, variant, action="add", quantity=1, reason="damaged")

    assert response.status_code == 400


def test_quantity_must_be_positive(admin_client, variant):
    assert _adjust(admin_client, variant, action="add", quantity=0).status_code == 400
