import pytest
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user

from .factories import make_coupon

pytestmark = pytest.mark.django_db
URL = "/api/v1/admin/coupons/"


def staff_client() -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email="staff@example.com", is_staff=True, staff_role="owner")
    )
    return client


def test_customers_cannot_manage_coupons():
    customer = APIClient()
    customer.force_authenticate(make_user(email="customer@example.com"))

    assert customer.get(URL).status_code == 403
    assert customer.post(URL, {}, format="json").status_code == 403


def test_staff_can_create_list_and_switch_off_a_coupon():
    client = staff_client()

    created = client.post(
        URL, {"code": "eid-25", "kind": "percent", "value": 25, "usage_limit": 50}, format="json"
    )
    assert created.status_code == 201
    assert created.json()["code"] == "EID-25"

    listing = client.get(URL).json()
    assert [coupon["code"] for coupon in listing["results"]] == ["EID-25"]

    coupon_id = created.json()["id"]
    switched = client.patch(f"{URL}{coupon_id}/", {"is_active": False}, format="json")
    assert switched.json()["is_active"] is False


def test_bad_coupons_are_refused():
    client = staff_client()
    make_coupon(code="TAKEN")

    duplicate = client.post(URL, {"code": "taken", "kind": "percent", "value": 5}, format="json")
    too_much = client.post(URL, {"code": "BIG", "kind": "percent", "value": 150}, format="json")
    backwards = client.post(
        URL,
        {
            "code": "TIME",
            "kind": "fixed",
            "value": 100,
            "starts_at": "2030-02-01T00:00:00Z",
            "ends_at": "2030-01-01T00:00:00Z",
        },
        format="json",
    )

    assert duplicate.status_code == 400
    assert too_much.status_code == 400
    assert backwards.status_code == 400
