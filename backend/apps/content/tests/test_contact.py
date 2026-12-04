import pytest
from django.core import mail
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.content.models import ContactMessage

pytestmark = pytest.mark.django_db

VALID = {
    "name": "Hafsa Customer",
    "email": "Customer@Example.com",
    "phone_number": "+923001234567",
    "message": "Do you have this frock in size M?",
}


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def staff_client() -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email="staff@example.com", is_staff=True, staff_role="owner")
    )
    return client


def _send(client, **overrides):
    return client.post(reverse("api_v1:content:contact"), {**VALID, **overrides}, format="json")


def test_a_visitor_can_send_a_message(api_client):
    response = _send(api_client)

    assert response.status_code == 201
    stored = ContactMessage.objects.get()
    assert (stored.name, stored.email, stored.is_resolved) == (
        "Hafsa Customer",
        "customer@example.com",
        False,
    )


def test_the_store_is_emailed_when_an_address_is_configured(
    api_client, settings, django_capture_on_commit_callbacks
):
    settings.STORE_CONTACT_EMAIL = "shop@example.com"

    with django_capture_on_commit_callbacks(execute=True):
        _send(api_client)

    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["shop@example.com"]
    assert "Do you have this frock" in mail.outbox[0].body


def test_no_email_is_sent_when_no_store_address_is_configured(
    api_client, settings, django_capture_on_commit_callbacks
):
    settings.STORE_CONTACT_EMAIL = ""

    with django_capture_on_commit_callbacks(execute=True):
        _send(api_client)

    assert mail.outbox == []
    assert ContactMessage.objects.count() == 1  # still stored for the admin


@pytest.mark.parametrize(
    ("field", "value"),
    [("email", "not-an-email"), ("name", ""), ("message", "too short"), ("phone_number", "abc")],
)
def test_invalid_messages_are_rejected_per_field(api_client, field, value):
    response = _send(api_client, **{field: value})

    assert response.status_code == 400
    assert field in response.json()["error"]["details"]
    assert ContactMessage.objects.count() == 0


def test_a_bot_that_fills_the_hidden_field_is_thanked_but_nothing_is_kept(api_client):
    response = _send(api_client, website="http://spam.example")

    assert response.status_code == 201  # no hint to the bot that it was caught
    assert ContactMessage.objects.count() == 0


def test_the_form_is_rate_limited(api_client, monkeypatch):
    from django.core.cache import cache
    from rest_framework.throttling import ScopedRateThrottle

    monkeypatch.setattr(ScopedRateThrottle, "THROTTLE_RATES", {"contact": "2/min"})
    cache.clear()

    statuses = [_send(api_client).status_code for _ in range(4)]

    assert statuses == [201, 201, 429, 429]


def test_staff_see_open_messages_first_and_can_resolve_them(staff_client):
    older = ContactMessage.objects.create(
        name="A", email="a@example.com", message="First message here"
    )
    newer = ContactMessage.objects.create(
        name="B", email="b@example.com", message="Second message here"
    )

    listing = staff_client.get(reverse("api_v1:admin:message-list")).json()["results"]
    assert [m["id"] for m in listing] == [newer.pk, older.pk]

    resolved = staff_client.post(
        reverse("api_v1:admin:message-resolve", args=[newer.pk]), {"resolved": True}, format="json"
    ).json()
    assert resolved["is_resolved"] is True
    assert resolved["resolved_by_email"] == "staff@example.com"

    listing = staff_client.get(reverse("api_v1:admin:message-list")).json()["results"]
    assert [m["id"] for m in listing] == [older.pk, newer.pk]  # resolved ones move down
    open_only = staff_client.get(reverse("api_v1:admin:message-list"), {"state": "open"}).json()
    assert [m["id"] for m in open_only["results"]] == [older.pk]

    reopened = staff_client.post(
        reverse("api_v1:admin:message-resolve", args=[newer.pk]), {"resolved": False}, format="json"
    ).json()
    assert reopened["is_resolved"] is False


def test_messages_are_private_to_staff(api_client):
    ContactMessage.objects.create(name="A", email="a@example.com", message="Private message text")

    assert api_client.get(reverse("api_v1:admin:message-list")).status_code in (401, 403)
    customer = APIClient()
    customer.force_authenticate(make_user(email="customer@example.com"))
    assert customer.get(reverse("api_v1:admin:message-list")).status_code == 403


def test_the_dashboard_counts_open_messages(staff_client):
    ContactMessage.objects.create(name="A", email="a@example.com", message="Open message one")
    ContactMessage.objects.create(
        name="B", email="b@example.com", message="Done message two", is_resolved=True
    )

    assert staff_client.get(reverse("api_v1:admin:dashboard")).json()["open_messages"] == 1
