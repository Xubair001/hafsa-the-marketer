import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.orders import selectors, services
from apps.orders.enums import OrderStatus

from .factories import fill_cart, make_stocked_variant, place

pytestmark = pytest.mark.django_db


@pytest.fixture
def staff():
    return make_user(email="staff@example.com", is_staff=True, staff_role="owner")


@pytest.fixture
def order():
    variant = make_stocked_variant(code="T-1", stock=5)
    return place(fill_cart(lines=[(variant, 1)]))


def _advance(order, staff, *statuses):
    for status in statuses:
        services.change_order_status(order=order, new_status=status, actor=staff)


def _track(client, number, email):
    return client.post(
        reverse("api_v1:orders:track"), {"order_number": number, "email": email}, format="json"
    )


def test_a_guest_finds_their_order_by_number_and_email(order):
    response = _track(APIClient(), order.number, "buyer@example.com")

    assert response.status_code == 200
    body = response.json()
    assert body["public_id"] == str(order.public_id)
    assert [event["status"] for event in body["timeline"]] == ["pending"]


@pytest.mark.parametrize("typed", ["hm-{pk:06d}", " HM-{pk:06d} ", "{pk}", "HM{pk}"])
def test_the_order_number_may_be_typed_loosely(order, typed):
    response = _track(APIClient(), typed.format(pk=order.pk), "BUYER@example.com")

    assert response.status_code == 200


def test_a_wrong_email_or_number_gives_the_same_vague_answer(order):
    wrong_email = _track(APIClient(), order.number, "someone@else.com")
    wrong_number = _track(APIClient(), "HM-999999", "buyer@example.com")
    junk = _track(APIClient(), "not-a-number", "buyer@example.com")

    for response in (wrong_email, wrong_number, junk):
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "order_not_found"


def test_the_timeline_shows_status_moves_but_never_staff_notes(order, staff):
    _advance(order, staff, OrderStatus.CONFIRMED)
    services.add_order_note(order=order, note="Customer is fussy about colour", actor=staff)

    body = _track(APIClient(), order.number, "buyer@example.com").json()

    assert [event["status"] for event in body["timeline"]] == ["pending", "confirmed"]
    assert "fussy" not in str(body)


def test_tracking_can_only_be_added_once_the_order_is_packed(order, staff):
    with pytest.raises(services.TrackingNotAllowedError):
        services.set_tracking(order=order, courier_name="TCS", tracking_number="123", actor=staff)

    _advance(order, staff, OrderStatus.CONFIRMED, OrderStatus.PACKED)
    updated = services.set_tracking(
        order=order, courier_name=" TCS ", tracking_number=" 123 ", actor=staff
    )

    assert (updated.courier_name, updated.tracking_number) == ("TCS", "123")


def test_customers_see_the_courier_details_but_not_the_internal_log_line(order, staff):
    _advance(order, staff, OrderStatus.CONFIRMED, OrderStatus.PACKED, OrderStatus.SHIPPED)
    services.set_tracking(order=order, courier_name="Leopards", tracking_number="L-77", actor=staff)

    body = _track(APIClient(), order.number, "buyer@example.com").json()

    assert (body["courier_name"], body["tracking_number"]) == ("Leopards", "L-77")
    assert [event["status"] for event in body["timeline"]] == [
        "pending",
        "confirmed",
        "packed",
        "shipped",
    ]


def test_staff_set_tracking_through_the_admin_api(order, staff):
    _advance(order, staff, OrderStatus.CONFIRMED, OrderStatus.PACKED)
    client = APIClient()
    client.force_authenticate(staff)

    response = client.post(
        reverse("api_v1:admin:order-tracking", args=[order.pk]),
        {"courier_name": "TCS", "tracking_number": "99"},
        format="json",
    )

    assert response.status_code == 200
    assert response.json()["tracking_number"] == "99"


def test_customers_cannot_use_the_admin_tracking_endpoint(order):
    response = APIClient().post(
        reverse("api_v1:admin:order-tracking", args=[order.pk]),
        {"courier_name": "TCS", "tracking_number": "99"},
        format="json",
    )

    assert response.status_code in (401, 403)


def test_the_delivery_moment_is_known_once_delivered(order, staff):
    assert selectors.get_delivered_at(order=order) is None
    _advance(
        order,
        staff,
        OrderStatus.CONFIRMED,
        OrderStatus.PACKED,
        OrderStatus.SHIPPED,
        OrderStatus.DELIVERED,
    )

    assert selectors.get_delivered_at(order=order) is not None


def test_staff_can_fix_the_delivery_details_until_the_order_ships(order, staff):
    client = APIClient()
    client.force_authenticate(staff)
    url = reverse("api_v1:admin:order-details", args=[order.pk])

    response = client.patch(url, {"city": "Lahore", "phone_number": "+923009998888"}, format="json")

    assert response.status_code == 200
    body = response.json()
    assert body["city"] == "Lahore" and body["phone_number"] == "+923009998888"
    assert body["history"][-1]["note"].startswith("Delivery details edited")

    _advance(order, staff, OrderStatus.CONFIRMED, OrderStatus.PACKED, OrderStatus.SHIPPED)
    locked = client.patch(url, {"city": "Karachi"}, format="json")
    assert locked.status_code == 409
    assert locked.json()["error"]["code"] == "order_not_editable"


def test_a_bad_phone_number_is_refused_when_editing(order, staff):
    client = APIClient()
    client.force_authenticate(staff)

    response = client.patch(
        reverse("api_v1:admin:order-details", args=[order.pk]),
        {"phone_number": "abc"},
        format="json",
    )

    assert response.status_code == 400
