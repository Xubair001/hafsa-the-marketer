from datetime import timedelta

import pytest
from django.core import mail
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.tests.factories import make_variant
from apps.exchanges import services
from apps.exchanges.enums import ExchangeStatus
from apps.exchanges.models import ExchangeRequest
from apps.inventory.models import StockLevel
from apps.inventory.tests.factories import stock_up
from apps.orders import services as order_services
from apps.orders.models import OrderStatusChange
from apps.orders.tests.factories import fill_cart, make_location_once, make_stocked_variant, place

pytestmark = pytest.mark.django_db

EMAIL = "buyer@example.com"


@pytest.fixture
def staff():
    return make_user(email="staff@example.com", is_staff=True, staff_role="owner")


@pytest.fixture
def delivered(staff):
    """A delivered order for one size-M frock, with size L also in stock."""
    variant = make_stocked_variant(code="X-1", size="M", stock=5)
    large = make_variant(product=variant.product, size="L")
    stock_up(variant=large, location=make_location_once(), quantity=3)
    order = place(fill_cart(lines=[(variant, 1)]))
    for status in ("confirmed", "packed", "shipped", "delivered"):
        order_services.change_order_status(order=order, new_status=status, actor=staff)
    return order, variant, large


def _ask(order, *, size="L", reason="too_small", email=EMAIL, client=None, item=None):
    item = item or order.items.first()
    return (client or APIClient()).post(
        reverse("api_v1:exchanges:create"),
        {
            "order": str(order.public_id),
            "item_id": item.pk,
            "requested_size": size,
            "reason": reason,
            "email": email,
        },
        format="json",
    )


def test_a_guest_can_ask_to_exchange_a_delivered_item(
    delivered, django_capture_on_commit_callbacks
):
    order, _, large = delivered

    with django_capture_on_commit_callbacks(execute=True):
        response = _ask(order)

    assert response.status_code == 201
    body = response.json()
    assert (body["current_size"], body["requested_size"], body["status"]) == ("M", "L", "requested")
    assert ExchangeRequest.objects.get().requested_variant == large
    assert any("exchange request" in message.subject for message in mail.outbox)


def test_the_signed_in_owner_does_not_need_to_type_their_email(delivered):
    order, _, _ = delivered
    owner = make_user(email="owner@example.com")
    order.user = owner
    order.save(update_fields=["user"])
    client = APIClient()
    client.force_authenticate(owner)

    assert _ask(order, email="", client=client).status_code == 201


def test_someone_else_cannot_ask_for_an_order_that_is_not_theirs(delivered):
    order, _, _ = delivered

    response = _ask(order, email="stranger@example.com")

    assert response.status_code == 404
    assert not ExchangeRequest.objects.exists()


def test_exchanges_open_only_after_delivery(delivered, staff):
    order, _, _ = delivered
    shipped = place(fill_cart(session_key="guest-2", lines=[(delivered[1], 1)]))

    response = _ask(shipped)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "exchange_not_eligible"


def test_the_window_closes_after_the_configured_days(delivered, settings):
    order, _, _ = delivered
    settings.EXCHANGE_WINDOW_DAYS = 7
    OrderStatusChange.objects.filter(order=order, to_status="delivered").update(
        created_at=timezone.now() - timedelta(days=8)
    )

    response = _ask(order)

    assert response.status_code == 409
    assert "window" in response.json()["error"]["message"]


def test_a_size_that_is_out_of_stock_or_unknown_is_refused(delivered):
    order, variant, large = delivered
    make_variant(product=variant.product, size="XL")  # exists but has no stock

    for size in ("XL", "S"):
        response = _ask(order, size=size)
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "exchange_size_unavailable"


def test_the_same_item_cannot_have_two_open_requests(delivered):
    order, _, _ = delivered
    assert _ask(order).status_code == 201

    again = _ask(order)

    assert again.status_code == 409
    assert ExchangeRequest.objects.count() == 1


def test_options_list_items_sizes_and_deadline(delivered):
    order, _, _ = delivered

    body = APIClient().get(reverse("api_v1:exchanges:options", args=[order.public_id])).json()

    assert body["window_days"] == 7
    assert body["deadline"] is not None
    assert body["items"][0]["available_sizes"] == ["L"]
    assert body["items"][0]["has_open_request"] is False
    _ask(order)
    body = APIClient().get(reverse("api_v1:exchanges:options", args=[order.public_id])).json()
    assert body["items"][0]["has_open_request"] is True
    assert body["requests"][0]["status"] == "requested"


def test_options_are_empty_before_delivery(delivered):
    placed = place(fill_cart(session_key="guest-3", lines=[(delivered[1], 1)]))

    body = APIClient().get(reverse("api_v1:exchanges:options", args=[placed.public_id])).json()

    assert body["deadline"] is None
    assert body["items"] == []


def test_completing_an_exchange_swaps_the_stock(delivered, staff):
    order, variant, large = delivered
    _ask(order)
    exchange = ExchangeRequest.objects.get()
    m_before = StockLevel.objects.get(variant=variant).quantity_on_hand
    l_before = StockLevel.objects.get(variant=large).quantity_on_hand

    services.resolve_exchange(exchange=exchange, new_status=ExchangeStatus.APPROVED, actor=staff)
    services.resolve_exchange(exchange=exchange, new_status=ExchangeStatus.COMPLETED, actor=staff)

    assert StockLevel.objects.get(variant=variant).quantity_on_hand == m_before + 1
    assert StockLevel.objects.get(variant=large).quantity_on_hand == l_before - 1


def test_completing_is_refused_if_the_new_size_sold_out_meanwhile(delivered, staff):
    order, _, large = delivered
    _ask(order)
    exchange = ExchangeRequest.objects.get()
    services.resolve_exchange(exchange=exchange, new_status=ExchangeStatus.APPROVED, actor=staff)
    StockLevel.objects.filter(variant=large).update(quantity_on_hand=0)

    with pytest.raises(services.InvalidExchangeChangeError):
        services.resolve_exchange(
            exchange=exchange, new_status=ExchangeStatus.COMPLETED, actor=staff
        )
    exchange.refresh_from_db()
    assert exchange.status == ExchangeStatus.APPROVED


def test_decisions_follow_the_workflow_and_close_the_request(delivered, staff):
    order, _, _ = delivered
    _ask(order)
    exchange = ExchangeRequest.objects.get()

    with pytest.raises(services.InvalidExchangeChangeError):
        services.resolve_exchange(
            exchange=exchange, new_status=ExchangeStatus.COMPLETED, actor=staff
        )
    services.resolve_exchange(
        exchange=exchange, new_status=ExchangeStatus.REJECTED, actor=staff, staff_note="Worn"
    )
    with pytest.raises(services.InvalidExchangeChangeError):
        services.resolve_exchange(
            exchange=exchange, new_status=ExchangeStatus.APPROVED, actor=staff
        )
    # A declined request frees the item for a new one.
    assert _ask(order).status_code == 201


def test_the_customer_is_emailed_the_decision(delivered, staff, django_capture_on_commit_callbacks):
    order, _, _ = delivered
    _ask(order)
    mail.outbox.clear()

    exchange = ExchangeRequest.objects.get()
    with django_capture_on_commit_callbacks(execute=True):
        services.resolve_exchange(
            exchange=exchange, new_status=ExchangeStatus.REJECTED, actor=staff, staff_note="Worn"
        )

    assert len(mail.outbox) == 1
    assert "declined" in mail.outbox[0].subject
    assert "Worn" in mail.outbox[0].body


def test_staff_manage_exchanges_through_the_admin_api(delivered, staff):
    order, _, _ = delivered
    _ask(order)
    client = APIClient()
    client.force_authenticate(staff)

    listing = client.get(reverse("api_v1:admin:exchange-list"), {"status": "requested"}).json()
    exchange_id = listing["results"][0]["id"]
    assert listing["results"][0]["allowed_next_statuses"][0]["value"] == "approved"
    resolved = client.post(
        reverse("api_v1:admin:exchange-resolve", args=[exchange_id]),
        {"status": "approved", "staff_note": "Send it back"},
        format="json",
    )

    assert resolved.status_code == 200
    assert resolved.json()["status"] == "approved"
    assert (
        client.get(reverse("api_v1:admin:exchange-list"), {"status": "requested"}).json()["results"]
        == []
    )


def test_customers_cannot_use_the_admin_exchange_endpoints(delivered):
    response = APIClient().get(reverse("api_v1:admin:exchange-list"))

    assert response.status_code in (401, 403)
