import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.inventory.tests.factories import make_location
from apps.orders import services as order_services
from apps.orders.tests.factories import fill_cart, make_stocked_variant, place

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client() -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email="staff@example.com", is_staff=True, staff_role="owner")
    )
    return client


def _summary(client):
    return client.get(reverse("api_v1:admin:dashboard")).json()


def test_an_empty_shop_shows_zeros_and_a_full_seven_day_series(admin_client):
    summary = _summary(admin_client)

    assert summary["today"] == {"orders": 0, "revenue_minor": 0}
    assert summary["pending_orders"] == 0
    assert len(summary["sales_last_7_days"]) == 7
    assert summary["recent_orders"] == []


def test_todays_sales_pending_orders_and_top_products_are_counted(admin_client):
    first = make_stocked_variant(code="A-1", price_minor=1_000_000, stock=10)
    second = make_stocked_variant(code="B-1", price_minor=500_000, stock=10)
    place(fill_cart(session_key="one", lines=[(first, 3)]))
    place(fill_cart(session_key="two", lines=[(first, 1), (second, 2)]))

    summary = _summary(admin_client)

    assert summary["today"] == {"orders": 2, "revenue_minor": 3_000_000 + 2_000_000}
    assert summary["pending_orders"] == 2
    assert summary["top_products_30_days"][0]["product_code"] == "A-1"
    assert summary["top_products_30_days"][0]["units"] == 4
    assert summary["sales_last_7_days"][-1]["orders"] == 2
    assert len(summary["recent_orders"]) == 2


def test_cancelled_orders_are_not_counted_as_sales(admin_client):
    variant = make_stocked_variant(code="A-1", price_minor=1_000_000, stock=10)
    order = place(fill_cart(lines=[(variant, 1)]))
    staff = make_user(email="other-staff@example.com", is_staff=True, staff_role="owner")
    order_services.change_order_status(order=order, new_status="cancelled", actor=staff)

    summary = _summary(admin_client)

    assert summary["today"] == {"orders": 0, "revenue_minor": 0}
    assert summary["pending_orders"] == 0


def test_low_stock_sizes_are_listed(admin_client):
    make_location()
    make_stocked_variant(code="LOW-1", stock=1)

    low = _summary(admin_client)["low_stock"]

    assert low["count"] == 1
    assert low["items"][0]["product_code"] == "LOW-1"
