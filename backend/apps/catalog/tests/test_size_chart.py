import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.enums import ProductStatus
from apps.catalog.tests.factories import make_category, make_product, make_variant

pytestmark = pytest.mark.django_db
CHART = "Size,Bust (in),Length (in)\nS,34,40\nM,36,41"


@pytest.fixture
def owner() -> APIClient:
    api = APIClient()
    api.force_authenticate(make_user(email="owner@example.com", is_staff=True, staff_role="owner"))
    return api


def _save(owner, product, chart):
    return owner.patch(
        reverse("api_v1:admin:product-detail", args=[product.pk]),
        {"size_chart": chart},
        format="json",
    )


def test_owner_saves_a_size_chart_and_shoppers_see_it(owner):
    product = make_product(category=make_category(), slug="rose", status=ProductStatus.ACTIVE)
    make_variant(product=product)

    assert _save(owner, product, CHART).status_code == 200

    shown = APIClient().get(reverse("api_v1:catalog:product-detail", args=["rose"]))
    assert shown.json()["size_chart"] == CHART


def test_a_ragged_or_single_line_chart_is_refused(owner):
    product = make_product(
        category=make_category(),
    )

    ragged = _save(owner, product, "Size,Bust\nS,34,40")
    lonely = _save(owner, product, "Size,Bust")

    assert ragged.status_code == 400
    assert lonely.status_code == 400


def test_chart_can_be_cleared(owner):
    product = make_product(
        category=make_category(),
    )
    _save(owner, product, CHART)

    assert _save(owner, product, "").status_code == 200
    product.refresh_from_db()
    assert product.size_chart == ""
