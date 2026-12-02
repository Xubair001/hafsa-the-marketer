import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from .factories import make_address, make_user

pytestmark = pytest.mark.django_db

PASSWORD = "Str0ng-Passw0rd!"


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


def test_register_creates_account_and_signs_in(api_client):
    response = api_client.post(
        reverse("api_v1:accounts:register"),
        {"email": "new@example.com", "password": PASSWORD, "full_name": "New Customer"},
        format="json",
    )

    assert response.status_code == 201
    assert response.json()["email"] == "new@example.com"
    assert api_client.get(reverse("api_v1:accounts:me")).status_code == 200


def test_register_rejects_weak_password(api_client):
    response = api_client.post(
        reverse("api_v1:accounts:register"),
        {"email": "new@example.com", "password": "12345678"},
        format="json",
    )

    assert response.status_code == 400
    assert "password" in response.json()["error"]["details"]


def test_register_duplicate_email_returns_conflict(api_client):
    make_user(email="taken@example.com")

    response = api_client.post(
        reverse("api_v1:accounts:register"),
        {"email": "taken@example.com", "password": PASSWORD},
        format="json",
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "email_already_registered"


def test_login_then_logout(api_client):
    make_user()

    login = api_client.post(
        reverse("api_v1:accounts:login"),
        {"email": "customer@example.com", "password": PASSWORD},
        format="json",
    )
    assert login.status_code == 200

    assert api_client.post(reverse("api_v1:accounts:logout")).status_code == 204
    assert api_client.get(reverse("api_v1:accounts:me")).status_code in (401, 403)


def test_login_with_wrong_password_is_rejected(api_client):
    make_user()

    response = api_client.post(
        reverse("api_v1:accounts:login"),
        {"email": "customer@example.com", "password": "nope"},
        format="json",
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_credentials"


def test_profile_requires_authentication(api_client):
    assert api_client.get(reverse("api_v1:accounts:me")).status_code in (401, 403)


def test_user_only_sees_their_own_addresses(api_client):
    me = make_user(email="me@example.com")
    other = make_user(email="other@example.com")
    make_address(user=me, city="Faisalabad")
    make_address(user=other, city="Karachi")
    api_client.force_authenticate(me)

    response = api_client.get(reverse("api_v1:accounts:address-list"))

    assert [item["city"] for item in response.json()] == ["Faisalabad"]


def test_address_crud_flow(api_client):
    api_client.force_authenticate(make_user())
    payload = {
        "recipient_name": "Hafsa Customer",
        "phone_number": "+923001234567",
        "line_1": "12 Garden Road",
        "city": "Faisalabad",
    }

    created = api_client.post(reverse("api_v1:accounts:address-list"), payload, format="json")
    assert created.status_code == 201
    address_id = created.json()["id"]

    payload["city"] = "Lahore"
    updated = api_client.put(
        reverse("api_v1:accounts:address-detail", args=[address_id]), payload, format="json"
    )
    assert updated.json()["city"] == "Lahore"

    deleted = api_client.delete(reverse("api_v1:accounts:address-detail", args=[address_id]))
    assert deleted.status_code == 204


def test_repeated_sign_in_attempts_are_rate_limited(api_client, monkeypatch):
    from django.core.cache import cache
    from rest_framework.throttling import ScopedRateThrottle

    monkeypatch.setattr(ScopedRateThrottle, "THROTTLE_RATES", {"auth": "3/min"})
    cache.clear()
    make_user()
    attempt = {"email": "customer@example.com", "password": "wrong-password"}

    statuses = [
        api_client.post(reverse("api_v1:accounts:login"), attempt, format="json").status_code
        for _ in range(5)
    ]

    assert statuses == [400, 400, 400, 429, 429]
