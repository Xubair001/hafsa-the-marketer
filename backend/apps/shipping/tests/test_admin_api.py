import pytest
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.shipping.models import ShippingRule

pytestmark = pytest.mark.django_db
URL = "/api/v1/admin/shipping-rules/"


def staff_client() -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email="staff@example.com", is_staff=True, staff_role="owner")
    )
    return client


def test_only_staff_can_see_shipping_rules():
    assert APIClient().get(URL).status_code in (401, 403)
    customer = APIClient()
    customer.force_authenticate(make_user(email="customer@example.com"))
    assert customer.get(URL).status_code == 403


def test_staff_can_add_change_and_remove_a_rule():
    client = staff_client()

    created = client.post(
        URL, {"name": "UAE", "country_code": "ae", "fee_minor": 200_000}, format="json"
    )
    assert created.status_code == 201
    assert created.json()["country_code"] == "AE"

    rule_id = created.json()["id"]
    changed = client.patch(f"{URL}{rule_id}/", {"fee_minor": 150_000}, format="json")
    assert changed.json()["fee_minor"] == 150_000

    assert client.delete(f"{URL}{rule_id}/").status_code == 204
    assert not ShippingRule.objects.filter(pk=rule_id).exists()


def test_a_country_can_only_have_one_rule_and_codes_are_checked():
    client = staff_client()
    ShippingRule.objects.get_or_create(country_code="PK", defaults={"name": "Pakistan"})

    duplicate = client.post(
        URL, {"name": "Again", "country_code": "PK", "fee_minor": 1}, format="json"
    )
    nonsense = client.post(
        URL, {"name": "Bad", "country_code": "PAK1", "fee_minor": 1}, format="json"
    )

    assert duplicate.status_code == 400
    assert nonsense.status_code == 400
