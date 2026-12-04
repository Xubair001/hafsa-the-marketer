import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog import services as catalog_services
from apps.catalog.tests.factories import make_category, make_product

pytestmark = pytest.mark.django_db


def team(role="manager") -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email=f"{role}@example.com", is_staff=True, staff_role=role)
    )
    return client


def lookup(path: str):
    return APIClient().get(reverse("api_v1:content:redirect-lookup"), {"path": path})


def test_a_redirect_sends_the_old_address_to_the_new_one():
    created = team().post(
        reverse("api_v1:admin:redirect-list"),
        {"from_path": "/old-sale/", "to_path": "/collections/all"},
        format="json",
    )

    assert created.status_code == 201
    found = lookup("/old-sale")
    assert found.status_code == 200
    assert found.json() == {"to_path": "/collections/all", "is_permanent": True}


def test_an_unknown_address_has_no_redirect():
    assert lookup("/nothing-here").status_code == 404


def test_bad_redirects_are_refused():
    manager = team()
    url = reverse("api_v1:admin:redirect-list")

    assert (
        manager.post(url, {"from_path": "no-slash", "to_path": "/x"}, format="json").status_code
        == 400
    )
    assert (
        manager.post(url, {"from_path": "/same", "to_path": "/same"}, format="json").status_code
        == 400
    )
    assert (
        manager.post(
            url, {"from_path": "//evil.example", "to_path": "/x"}, format="json"
        ).status_code
        == 400
    )
    manager.post(url, {"from_path": "/a", "to_path": "/b"}, format="json")
    assert manager.post(url, {"from_path": "/b", "to_path": "/a"}, format="json").status_code == 400


def test_staff_cannot_manage_redirects():
    response = team("staff").post(
        reverse("api_v1:admin:redirect-list"), {"from_path": "/a", "to_path": "/b"}, format="json"
    )

    assert response.status_code == 403


def test_renaming_a_product_keeps_its_old_link_working_and_renaming_back_clears_it():
    product = make_product(category=make_category(), code="NP-1", slug="old-name")

    catalog_services.update_product(product=product, slug="new-name")
    assert lookup("/products/old-name").json()["to_path"] == "/products/new-name"

    catalog_services.update_product(product=product, slug="old-name")
    assert lookup("/products/old-name").status_code == 404
    assert lookup("/products/new-name").json()["to_path"] == "/products/old-name"
