import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.tests.factories import make_variant
from apps.inventory.models import StockLevel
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


def test_the_dashboard_counts_what_needs_attention_and_the_month(admin_client):
    variant = make_stocked_variant(code="D-1", price_minor=1_000_000, stock=10)
    place(fill_cart(session_key="a", lines=[(variant, 2)]))
    place(fill_cart(session_key="b", lines=[(variant, 1)]))

    summary = admin_client.get(reverse("api_v1:admin:dashboard")).json()

    assert summary["last_30_days"]["orders"] == 2
    assert summary["last_30_days"]["revenue_minor"] == 3_000_000
    assert summary["last_30_days"]["average_order_minor"] == 1_500_000
    assert summary["last_30_days"]["previous_orders"] == 0
    # Both orders used the same email, so there is one customer, and they are new.
    assert summary["customers"] == {"total": 1, "new_last_7_days": 1}
    assert summary["exchanges_waiting"] == 0
    assert summary["restock_waiting"] == 0


def test_customers_are_grouped_by_email_and_skip_cancelled_orders_in_spend(admin_client):
    variant = make_stocked_variant(code="D-2", price_minor=1_000_000, stock=10)
    keep = place(fill_cart(session_key="a", lines=[(variant, 1)]))
    cancel = place(fill_cart(session_key="b", lines=[(variant, 1)]))
    staff = make_user(email="s2@example.com", is_staff=True, staff_role="owner")
    order_services.change_order_status(order=cancel, new_status="cancelled", actor=staff)

    rows = admin_client.get(reverse("api_v1:admin:customer-list")).json()["results"]

    assert len(rows) == 1
    assert rows[0]["email"] == "buyer@example.com"
    assert rows[0]["orders"] == 2
    assert rows[0]["spent_minor"] == keep.total_minor
    assert rows[0]["has_account"] is False


def test_customers_can_be_searched(admin_client):
    variant = make_stocked_variant(code="D-3", stock=10)
    place(fill_cart(session_key="a", lines=[(variant, 1)]))

    found = admin_client.get(reverse("api_v1:admin:customer-list"), {"q": "buyer@"}).json()
    missing = admin_client.get(reverse("api_v1:admin:customer-list"), {"q": "zzz"}).json()

    assert found["count"] == 1
    assert missing["count"] == 0


def test_the_stock_list_shows_scarcest_first_and_can_be_narrowed(admin_client):
    plenty = make_stocked_variant(code="S-1", stock=20)
    low = make_stocked_variant(code="S-2", stock=2)
    out = make_variant(product=low.product, size="L")
    StockLevel.objects.create(variant=out, location=StockLevel.objects.first().location)

    rows = admin_client.get(reverse("api_v1:admin:stock-overview")).json()["results"]
    assert [row["available"] for row in rows] == [0, 2, 20]

    low_only = admin_client.get(reverse("api_v1:admin:stock-overview"), {"state": "low"}).json()
    out_only = admin_client.get(reverse("api_v1:admin:stock-overview"), {"state": "out"}).json()
    assert [row["product_code"] for row in low_only["results"]] == ["S-2"]
    assert [row["size"] for row in out_only["results"]] == ["L"]
    searched = admin_client.get(reverse("api_v1:admin:stock-overview"), {"q": "S-1"}).json()
    assert [row["variant_id"] for row in searched["results"]] == [plenty.pk]


def test_these_lists_are_staff_only():
    for name in ("customer-list", "stock-overview"):
        assert APIClient().get(reverse(f"api_v1:admin:{name}")).status_code in (401, 403)
