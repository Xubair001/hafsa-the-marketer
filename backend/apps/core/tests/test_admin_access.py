"""Every admin endpoint must refuse anyone who is not staff."""

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user

pytestmark = pytest.mark.django_db

ADMIN_ENDPOINTS = [
    ("get", "api_v1:admin:dashboard", []),
    ("get", "api_v1:admin:product-list", []),
    ("post", "api_v1:admin:product-list", []),
    ("get", "api_v1:admin:category-list", []),
    ("get", "api_v1:admin:order-list", []),
    ("get", "api_v1:admin:order-detail", [1]),
    ("post", "api_v1:admin:order-status", [1]),
    ("post", "api_v1:admin:variant-stock", [1]),
    ("post", "api_v1:admin:image-upload", [1]),
]


@pytest.mark.parametrize(("method", "route", "args"), ADMIN_ENDPOINTS)
def test_visitors_are_refused(method, route, args):
    response = getattr(APIClient(), method)(reverse(route, args=args))

    assert response.status_code in (401, 403)


@pytest.mark.parametrize(("method", "route", "args"), ADMIN_ENDPOINTS)
def test_ordinary_customers_are_refused(method, route, args):
    client = APIClient()
    client.force_authenticate(make_user(email="customer@example.com"))

    response = getattr(client, method)(reverse(route, args=args))

    assert response.status_code == 403
    assert response.json()["error"]["message"] == "You do not have access to the admin area."


def test_deactivated_staff_are_refused():
    client = APIClient()
    client.force_authenticate(
        make_user(email="gone@example.com", is_staff=True, staff_role="owner", is_active=False)
    )

    assert client.get(reverse("api_v1:admin:dashboard")).status_code in (401, 403)


def test_staff_are_allowed():
    client = APIClient()
    client.force_authenticate(
        make_user(email="staff@example.com", is_staff=True, staff_role="owner")
    )

    assert client.get(reverse("api_v1:admin:dashboard")).status_code == 200
