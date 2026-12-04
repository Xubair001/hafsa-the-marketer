import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.models import Product
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory import selectors as inventory_selectors
from apps.inventory.models import Location
from apps.inventory.tests.factories import make_location, stock_up

pytestmark = pytest.mark.django_db

HEADER = "code,name,category,size,price,original_price,stock,fabric,description,status,sku\n"


def manager() -> APIClient:
    client = APIClient()
    client.force_authenticate(make_user(email="m@example.com", is_staff=True, staff_role="manager"))
    return client


def upload(client: APIClient, csv_text: str, *, dry_run: bool = False):
    file = SimpleUploadedFile("products.csv", csv_text.encode(), content_type="text/csv")
    return client.post(
        reverse("api_v1:admin:product-import"),
        {"file": file, "dry_run": "true" if dry_run else "false"},
        format="multipart",
    )


@pytest.fixture
def shop():
    make_location()
    return make_category(name="Frocks", slug="frocks")


def test_a_file_creates_products_sizes_and_stock(shop):
    body = HEADER + (
        "NP-101,Rose Frock,Frocks,S,12500,,5,Lawn,Soft lawn,,\n"
        "NP-101,Rose Frock,Frocks,M,12500,15000,8,,,,\n"
    )

    result = upload(manager(), body).json()

    assert result["saved"] is True
    assert (result["products_created"], result["sizes_created"]) == (1, 2)
    product = Product.objects.get(code="NP-101")
    assert product.status == "draft" and product.fabric == "Lawn"
    medium = product.variants.get(size="M")
    assert (medium.price_minor, medium.compare_at_price_minor) == (1_250_000, 1_500_000)
    on_hand = inventory_selectors.get_stock_snapshots(variant_ids=[medium.pk])[medium.pk]["on_hand"]
    assert on_hand == 8


def test_a_rehearsal_checks_the_file_but_saves_nothing(shop):
    result = upload(
        manager(), HEADER + "NP-101,Rose Frock,Frocks,S,12500,,5,,,,\n", dry_run=True
    ).json()

    assert result["saved"] is False and result["errors"] == []
    assert result["new_products"] == 1
    assert Product.objects.count() == 0


def test_any_problem_means_nothing_is_saved_and_each_problem_names_its_row(shop):
    body = HEADER + (
        "NP-101,Rose Frock,Frocks,S,12500,,5,,,,\n"
        "NP-102,Blue Frock,Nowhere,M,9000,,2,,,,\n"
        "NP-103,Green Frock,Frocks,HUGE,9000,,2,,,,\n"
    )

    result = upload(manager(), body).json()

    assert result["saved"] is False
    rows = {error["row"]: error["message"] for error in result["errors"]}
    assert "no category called 'Nowhere'" in rows[3]
    assert "not a size we know" in rows[4]
    assert Product.objects.count() == 0


def test_existing_products_get_new_prices_and_stock_set_to_the_number_given(shop):
    product = make_product(category=shop, code="NP-200")
    variant = make_variant(product=product, size="M", price_minor=1_000_000, sku="NP-200-M")
    stock_up(variant=variant, location=Location.objects.get(), quantity=10)

    result = upload(manager(), HEADER + "NP-200,,,M,11000,,4,,,,\n").json()

    assert result["saved"] is True and result["products_updated"] == 1
    variant.refresh_from_db()
    assert variant.price_minor == 1_100_000
    assert (
        inventory_selectors.get_stock_snapshots(variant_ids=[variant.pk])[variant.pk]["on_hand"]
        == 4
    )


def test_a_new_product_cannot_be_published_by_the_file(shop):
    result = upload(manager(), HEADER + "NP-300,Gown,Frocks,M,9000,,1,,,active,\n").json()

    assert result["saved"] is False
    assert "add photos first" in result["errors"][0]["message"]


def test_staff_cannot_import_and_the_template_downloads(shop):
    staff = APIClient()
    staff.force_authenticate(make_user(email="s@example.com", is_staff=True, staff_role="staff"))

    assert upload(staff, HEADER).status_code == 403
    template = manager().get(reverse("api_v1:admin:product-import-template"))
    assert template.status_code == 200
    assert template.content.decode().startswith("code,name,category")


def test_a_semicolon_file_from_a_european_spreadsheet_is_understood(shop):
    body = HEADER.replace(",", ";") + "NP-400;Frock;Frocks;S;5000;;1;;;;\n"

    assert upload(manager(), body).json()["saved"] is True


def _jpeg(name: str) -> SimpleUploadedFile:
    buffer = io.BytesIO()
    Image.new("RGB", (900, 1200), "#c9b79c").save(buffer, "JPEG")
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/jpeg")


def test_photos_are_matched_to_products_by_file_name(shop):
    make_product(category=shop, code="NP-500")
    response = manager().post(
        reverse("api_v1:admin:product-import-photos"),
        {"images": [_jpeg("NP-500.jpg"), _jpeg("NP-500_2.jpg"), _jpeg("UNKNOWN.jpg")]},
        format="multipart",
    )

    result = response.json()
    assert result["attached"] == 2 and result["unmatched"] == ["UNKNOWN.jpg"]
    assert Product.objects.get(code="NP-500").images.count() == 2
