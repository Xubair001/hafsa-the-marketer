import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.inventory.models import StockLevel, StockMovement
from apps.orders.enums import OrderStatus, PaymentStatus

from .factories import fill_cart, make_stocked_variant, place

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
def order():
    variant = make_stocked_variant(code="A-1", price_minor=1_000_000, stock=5)
    return place(fill_cart(lines=[(variant, 2)])), variant


def _set_status(client, order, status, note=""):
    return client.post(
        reverse("api_v1:admin:order-status", args=[order.pk]),
        {"status": status, "note": note},
        format="json",
    )


def test_staff_see_the_full_order_including_contact_details(admin_client, order):
    placed, _ = order

    detail = admin_client.get(reverse("api_v1:admin:order-detail", args=[placed.pk])).json()

    assert detail["email"] == "buyer@example.com"
    assert detail["phone_number"] == "+923001234567"
    assert detail["line_1"] == "12 Garden Road"
    assert detail["allowed_next_statuses"] == [
        {"value": "confirmed", "label": "Confirmed"},
        {"value": "cancelled", "label": "Cancelled"},
    ]


def test_orders_can_be_found_by_number_name_or_status(admin_client, order):
    placed, _ = order
    url = reverse("api_v1:admin:order-list")

    by_number = admin_client.get(url, {"q": placed.number}).json()["results"]
    by_name = admin_client.get(url, {"q": "hafsa"}).json()["results"]
    wrong_status = admin_client.get(url, {"status": "shipped"}).json()["results"]

    assert [o["number"] for o in by_number] == [placed.number]
    assert len(by_name) == 1
    assert wrong_status == []


def test_an_order_moves_through_the_whole_workflow_with_a_timeline(admin_client, order, staff):
    placed, _ = order

    for status in ("confirmed", "packed", "shipped", "delivered"):
        response = _set_status(admin_client, placed, status, note=f"moved to {status}")
        assert response.status_code == 200, response.content

    detail = response.json()
    assert detail["status"] == "delivered"
    assert detail["payment_status"] == PaymentStatus.PAID  # cash collected on delivery
    assert [h["to_status"] for h in detail["history"]] == [
        "pending",
        "confirmed",
        "packed",
        "shipped",
        "delivered",
    ]
    assert detail["history"][-1]["changed_by"] == staff.email
    assert detail["allowed_next_statuses"] == [{"value": "returned", "label": "Returned"}]


@pytest.mark.parametrize(
    ("start", "target"),
    [
        (OrderStatus.PENDING, OrderStatus.SHIPPED),
        (OrderStatus.PENDING, OrderStatus.DELIVERED),
        (OrderStatus.CONFIRMED, OrderStatus.DELIVERED),
        (OrderStatus.SHIPPED, OrderStatus.CANCELLED),
    ],
)
def test_skipping_or_reversing_steps_is_refused(admin_client, order, start, target):
    placed, _ = order
    placed.status = start
    placed.save(update_fields=["status"])

    response = _set_status(admin_client, placed, target)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "invalid_status_change"
    placed.refresh_from_db()
    assert placed.status == start


def test_cancelling_puts_the_stock_back_on_the_shelf(admin_client, order):
    placed, variant = order
    assert StockLevel.objects.get(variant=variant).quantity_on_hand == 3

    _set_status(admin_client, placed, "cancelled", note="Customer called")

    assert StockLevel.objects.get(variant=variant).quantity_on_hand == 5
    assert StockMovement.objects.filter(reference=placed.number, reason="return").count() == 1


def test_a_cancelled_order_cannot_be_reopened_or_restocked_twice(admin_client, order):
    placed, variant = order
    _set_status(admin_client, placed, "cancelled")

    again = _set_status(admin_client, placed, "confirmed")

    assert again.status_code == 409
    assert StockLevel.objects.get(variant=variant).quantity_on_hand == 5


def test_a_returned_order_restocks_and_marks_the_payment_refunded(admin_client, order):
    placed, variant = order
    for status in ("confirmed", "packed", "shipped", "delivered", "returned"):
        _set_status(admin_client, placed, status)

    placed.refresh_from_db()
    assert placed.payment_status == PaymentStatus.REFUNDED
    assert StockLevel.objects.get(variant=variant).quantity_on_hand == 5


def test_staff_can_add_a_note_without_changing_the_status(admin_client, order):
    placed, _ = order

    response = admin_client.post(
        reverse("api_v1:admin:order-note", args=[placed.pk]),
        {"note": "Customer wants evening delivery"},
        format="json",
    )

    assert response.status_code == 201
    detail = response.json()
    assert detail["status"] == "pending"
    assert detail["history"][-1]["note"] == "Customer wants evening delivery"
