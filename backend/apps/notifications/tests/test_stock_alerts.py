import pytest
from django.core import mail
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.enums import ProductStatus
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory import services as inventory_services
from apps.inventory.tests.factories import make_location, stock_up
from apps.notifications import services
from apps.notifications.models import StockAlert

pytestmark = pytest.mark.django_db


@pytest.fixture
def location():
    return make_location()


@pytest.fixture
def sold_out(location):
    product = make_product(category=make_category(name="Pret"), code="N-1", name="Rose Frock")
    return make_variant(product=product, size="M")


def _subscribe(variant, email="Fan@Example.com"):
    return APIClient().post(
        reverse("api_v1:notifications:stock-alert-create"),
        {"variant_id": variant.pk, "email": email},
        format="json",
    )


def test_a_shopper_can_ask_to_be_told_when_a_size_is_back(sold_out):
    response = _subscribe(sold_out)

    assert response.status_code == 201
    assert StockAlert.objects.get().email == "fan@example.com"


def test_asking_twice_keeps_one_alert(sold_out):
    _subscribe(sold_out)
    _subscribe(sold_out, "fan@example.com")

    assert StockAlert.objects.count() == 1


def test_a_size_that_is_in_stock_does_not_need_an_alert(sold_out, location):
    stock_up(variant=sold_out, location=location, quantity=2)

    response = _subscribe(sold_out)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "already_in_stock"
    assert not StockAlert.objects.exists()


def test_unknown_or_hidden_sizes_are_not_found(sold_out):
    sold_out.product.status = ProductStatus.DRAFT
    sold_out.product.save(update_fields=["status"])

    hidden = _subscribe(sold_out)
    unknown = APIClient().post(
        reverse("api_v1:notifications:stock-alert-create"),
        {"variant_id": 999999, "email": "a@b.com"},
        format="json",
    )

    assert hidden.status_code == unknown.status_code == 404


def test_a_bad_email_is_rejected(sold_out):
    assert _subscribe(sold_out, "not-an-email").status_code == 400


def test_everyone_waiting_is_emailed_once_when_stock_arrives(
    sold_out, location, django_capture_on_commit_callbacks
):
    _subscribe(sold_out, "one@example.com")
    _subscribe(sold_out, "two@example.com")

    with django_capture_on_commit_callbacks(execute=True):
        inventory_services.receive_stock(variant_id=sold_out.pk, location=location, quantity=3)

    assert sorted(message.to[0] for message in mail.outbox) == [
        "one@example.com",
        "two@example.com",
    ]
    assert "Rose Frock" in mail.outbox[0].subject
    assert "/products/n-1" in mail.outbox[0].body
    assert not StockAlert.objects.filter(notified_at__isnull=True).exists()

    mail.outbox.clear()
    with django_capture_on_commit_callbacks(execute=True):
        inventory_services.receive_stock(variant_id=sold_out.pk, location=location, quantity=1)
    assert mail.outbox == []


def test_nobody_is_emailed_while_the_size_is_still_sold_out(sold_out):
    _subscribe(sold_out)

    assert services.notify_back_in_stock(variant_id=sold_out.pk) == 0
    assert mail.outbox == []


def test_a_closed_alert_can_be_reopened_by_asking_again(sold_out, location):
    _subscribe(sold_out)
    stock_up(variant=sold_out, location=location, quantity=1)
    services.notify_back_in_stock(variant_id=sold_out.pk)
    inventory_services.remove_stock(variant_id=sold_out.pk, location=location, quantity=1)

    assert _subscribe(sold_out).status_code == 201
    assert StockAlert.objects.count() == 2


def test_staff_see_which_sizes_are_most_wanted(sold_out):
    other = make_variant(product=sold_out.product, size="L")
    _subscribe(sold_out, "a@example.com")
    _subscribe(sold_out, "b@example.com")
    _subscribe(other, "c@example.com")
    client = APIClient()
    client.force_authenticate(
        make_user(email="staff@example.com", is_staff=True, staff_role="owner")
    )

    rows = client.get(reverse("api_v1:admin:stock-demand")).json()["results"]

    assert [(row["size"], row["waiting"]) for row in rows] == [("M", 2), ("L", 1)]
    assert rows[0]["product_name"] == "Rose Frock"


def test_customers_cannot_read_the_demand_list():
    assert APIClient().get(reverse("api_v1:admin:stock-demand")).status_code in (401, 403)
