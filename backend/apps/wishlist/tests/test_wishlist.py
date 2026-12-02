import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.enums import ProductStatus
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.wishlist import services
from apps.wishlist.models import WishlistItem
from apps.wishlist.owner import WishlistOwner

pytestmark = pytest.mark.django_db

PASSWORD = "Str0ng-Passw0rd!"


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def frock():
    product = make_product(category=make_category(), code="F-1", name="Silk Frock")
    make_variant(product=product)
    return product


def _save(client, product):
    return client.post(
        reverse("api_v1:wishlist:item-list"), {"product": str(product.public_id)}, format="json"
    )


def _ids(client) -> list[str]:
    return client.get(reverse("api_v1:wishlist:ids")).json()["ids"]


def test_looking_at_an_empty_wishlist_creates_no_session_or_rows(api_client):
    response = api_client.get(reverse("api_v1:wishlist:detail"))

    assert response.json() == {"count": 0, "results": []}
    assert "sessionid" not in api_client.cookies
    assert WishlistItem.objects.count() == 0


def test_a_guest_can_save_and_the_page_lists_it_with_price_and_images(api_client, frock):
    assert _save(api_client, frock).status_code == 201

    listing = api_client.get(reverse("api_v1:wishlist:detail")).json()
    assert listing["count"] == 1
    assert listing["results"][0]["name"] == "Silk Frock"
    assert listing["results"][0]["starting_price_minor"] == 1_000_000
    assert _ids(api_client) == [str(frock.public_id)]


def test_saving_twice_keeps_one_entry(api_client, frock):
    _save(api_client, frock)
    _save(api_client, frock)

    assert WishlistItem.objects.count() == 1


def test_a_saved_product_can_be_removed(api_client, frock):
    _save(api_client, frock)

    response = api_client.delete(reverse("api_v1:wishlist:item-detail", args=[frock.public_id]))

    assert response.json() == {"ids": []}
    assert WishlistItem.objects.count() == 0


def test_removing_something_not_saved_is_harmless(api_client, frock):
    response = api_client.delete(reverse("api_v1:wishlist:item-detail", args=[frock.public_id]))

    assert response.status_code == 200


def test_two_visitors_never_see_each_others_wishlist(frock):
    first, second = APIClient(), APIClient()
    _save(first, frock)

    assert _ids(second) == []


def test_unavailable_products_cannot_be_saved(api_client):
    draft = make_product(category=make_category(), code="D-1", status=ProductStatus.DRAFT)

    response = _save(api_client, draft)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "product_not_available"


def test_products_taken_off_sale_drop_out_of_the_page(api_client, frock):
    _save(api_client, frock)
    frock.status = ProductStatus.ARCHIVED
    frock.save()

    assert api_client.get(reverse("api_v1:wishlist:detail")).json()["count"] == 0


def test_newest_saved_comes_first(api_client):
    category = make_category()
    first = make_product(category=category, code="A-1")
    second = make_product(category=category, code="B-1")
    for product in (first, second):
        make_variant(product=product)
        _save(api_client, product)

    codes = [
        item["code"] for item in api_client.get(reverse("api_v1:wishlist:detail")).json()["results"]
    ]

    assert codes == ["B-1", "A-1"]


def test_a_guest_wishlist_follows_the_customer_after_sign_in(api_client, frock):
    make_user(email="shopper@example.com", password=PASSWORD)
    _save(api_client, frock)

    api_client.post(
        reverse("api_v1:accounts:login"),
        {"email": "shopper@example.com", "password": PASSWORD},
        format="json",
    )

    assert _ids(api_client) == [str(frock.public_id)]
    assert WishlistItem.objects.get().user.email == "shopper@example.com"


def test_merging_skips_products_the_customer_already_saved(frock):
    user = make_user()
    WishlistItem.objects.create(user=user, product=frock)
    WishlistItem.objects.create(session_key="guest-1", product=frock)

    services.merge_guest_into_user(session_key="guest-1", user=user)

    assert WishlistItem.objects.count() == 1


def test_the_wishlist_is_capped(frock, monkeypatch):
    from apps.wishlist.exceptions import WishlistFullError

    monkeypatch.setattr(services, "MAX_ITEMS", 0)

    with pytest.raises(WishlistFullError):
        services.add_product(
            owner=WishlistOwner(session_key="s"), product_public_id=frock.public_id
        )
