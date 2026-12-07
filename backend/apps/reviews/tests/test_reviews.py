import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.orders.enums import OrderStatus, PaymentMethod
from apps.orders.models import Order, OrderItem
from apps.reviews.models import Review

pytestmark = pytest.mark.django_db
GOOD = {"rating": 5, "title": "Lovely", "body": "The fabric is soft and the fit is perfect."}


@pytest.fixture
def product():
    return make_product(category=make_category(), code="NP-1", slug="rose")


def buy(user, product, *, status=OrderStatus.DELIVERED):
    variant = make_variant(product=product, sku=f"{product.code}-{user.pk}")
    order = Order.objects.create(
        user=user,
        email=user.email,
        phone_number="+923001234567",
        status=status,
        payment_method=PaymentMethod.CASH_ON_DELIVERY,
        recipient_name="Buyer",
        line_1="1 Road",
        city="Lahore",
        subtotal_minor=1000,
        total_minor=1000,
    )
    OrderItem.objects.create(
        order=order,
        variant=variant,
        product_name=product.name,
        product_code=product.code,
        sku=variant.sku,
        size=variant.size,
        unit_price_minor=1000,
        quantity=1,
        line_total_minor=1000,
    )


def client_for(user) -> APIClient:
    api = APIClient()
    api.force_authenticate(user)
    return api


def url(name, slug="rose"):
    return reverse(f"api_v1:reviews:{name}", args=[slug])


def test_a_customer_with_a_delivered_order_can_review_and_shoppers_see_it(product):
    user = make_user(email="a@example.com", full_name="Ayesha Khan")
    buy(user, product)

    posted = client_for(user).post(url("product-reviews"), GOOD, format="json")

    assert posted.status_code == 201
    listing = APIClient().get(url("product-reviews")).json()
    assert listing["results"][0]["author_name"] == "Ayesha K."
    assert listing["results"][0]["rating"] == 5
    assert listing["summary"]["count"] == 1
    assert listing["summary"]["average"] == 5.0
    assert listing["summary"]["distribution"]["5"] == 1
    assert "email" not in str(listing)


def test_someone_who_has_not_received_the_piece_cannot_review_it(product):
    user = make_user(email="a@example.com")
    buy(user, product, status=OrderStatus.SHIPPED)  # not delivered yet

    response = client_for(user).post(url("product-reviews"), GOOD, format="json")

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "purchase_required"


def test_one_review_per_customer_per_piece(product):
    user = make_user(email="a@example.com")
    buy(user, product)
    api = client_for(user)
    api.post(url("product-reviews"), GOOD, format="json")

    again = api.post(url("product-reviews"), GOOD, format="json")

    assert again.status_code == 409
    assert Review.objects.count() == 1


def test_signed_out_visitors_cannot_post_and_bad_input_is_refused(product):
    user = make_user(email="a@example.com")
    buy(user, product)

    assert APIClient().post(url("product-reviews"), GOOD, format="json").status_code == 403
    api = client_for(user)
    assert api.post(url("product-reviews"), {**GOOD, "rating": 6}, format="json").status_code == 400
    assert (
        api.post(url("product-reviews"), {**GOOD, "body": "short"}, format="json").status_code
        == 400
    )
    assert (
        api.post(url("product-reviews"), {**GOOD, "website": "x"}, format="json").status_code == 400
    )


def test_form_state_tells_the_page_what_to_show(product):
    buyer = make_user(email="a@example.com")
    stranger = make_user(email="b@example.com")
    buy(buyer, product)

    def state(client):
        return client.get(url("my-review-state")).json()["state"]

    assert state(APIClient()) == "signed_out"
    assert state(client_for(stranger)) == "not_purchased"
    assert state(client_for(buyer)) == "can_review"
    client_for(buyer).post(url("product-reviews"), GOOD, format="json")
    assert state(client_for(buyer)) == "reviewed"


def test_unknown_product_is_a_404():
    assert APIClient().get(url("product-reviews", "nope")).status_code == 404


def test_staff_can_hide_a_review_and_it_leaves_the_shop(product):
    user = make_user(email="a@example.com")
    buy(user, product)
    client_for(user).post(url("product-reviews"), GOOD, format="json")
    review = Review.objects.get()
    staff = make_user(email="s@example.com", is_staff=True, staff_role="staff")

    hidden = client_for(staff).patch(
        reverse("api_v1:admin:review-detail", args=[review.pk]),
        {"is_published": False},
        format="json",
    )

    assert hidden.status_code == 200
    assert APIClient().get(url("product-reviews")).json()["summary"]["count"] == 0
    listed = client_for(staff).get(reverse("api_v1:admin:review-list"), {"status": "hidden"})
    assert [item["id"] for item in listed.json()["results"]] == [review.pk]


def test_customers_cannot_use_the_staff_review_list():
    customer = make_user(email="a@example.com")

    response = client_for(customer).get(reverse("api_v1:admin:review-list"))

    assert response.status_code == 403
