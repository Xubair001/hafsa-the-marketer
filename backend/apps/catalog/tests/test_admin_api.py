import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.catalog.enums import ProductStatus
from apps.catalog.models import Product, ProductImage

from .factories import make_category, make_product, make_upload, make_variant

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def media_root(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def admin_client() -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email="owner@example.com", is_staff=True, staff_role="owner")
    )
    return client


def _product_payload(category, **overrides):
    return {"code": "NP-500", "name": "Rose Frock", "category": category.pk, **overrides}


def test_new_products_start_as_drafts_and_stay_hidden_from_the_shop(admin_client):
    category = make_category()

    created = admin_client.post(
        reverse("api_v1:admin:product-list"), _product_payload(category), format="json"
    )

    assert created.status_code == 201
    assert created.json()["status"] == "draft"
    assert created.json()["slug"] == "np-500"
    shop = APIClient().get(reverse("api_v1:catalog:product-list"))
    assert shop.json()["results"] == []


def test_publishing_makes_a_product_visible_in_the_shop(admin_client):
    category = make_category()
    product_id = admin_client.post(
        reverse("api_v1:admin:product-list"), _product_payload(category), format="json"
    ).json()["id"]
    admin_client.post(
        reverse("api_v1:admin:variant-create", args=[product_id]),
        {"sku": "NP-500-M", "size": "M", "price_minor": 1_200_000},
        format="json",
    )
    admin_client.post(
        reverse("api_v1:admin:image-upload", args=[product_id]),
        {"image": make_upload()},
        format="multipart",
    )

    admin_client.patch(
        reverse("api_v1:admin:product-detail", args=[product_id]),
        {"status": "active"},
        format="json",
    )

    shop = APIClient().get(reverse("api_v1:catalog:product-list")).json()["results"]
    assert [item["code"] for item in shop] == ["NP-500"]


def test_a_product_cannot_be_published_without_a_size_and_a_photo(admin_client):
    category = make_category()
    product_id = admin_client.post(
        reverse("api_v1:admin:product-list"), _product_payload(category), format="json"
    ).json()["id"]
    url = reverse("api_v1:admin:product-detail", args=[product_id])

    response = admin_client.patch(url, {"status": "active"}, format="json")

    assert response.status_code == 400
    message = response.json()["error"]["message"]
    assert "at least one size with a price" in message and "at least one photo" in message
    assert Product.objects.get(pk=product_id).status == "draft"


def test_a_new_product_cannot_be_created_already_live(admin_client):
    response = admin_client.post(
        reverse("api_v1:admin:product-list"),
        _product_payload(make_category(), status="active"),
        format="json",
    )

    assert response.status_code == 400
    assert Product.objects.count() == 0


def test_duplicate_product_code_is_a_clear_conflict(admin_client):
    category = make_category()
    make_product(category=category, code="NP-500")

    response = admin_client.post(
        reverse("api_v1:admin:product-list"), _product_payload(category), format="json"
    )

    assert response.status_code in (400, 409)
    assert "already exists" in response.json()["error"]["message"]


def test_listing_supports_search_and_status_filter(admin_client):
    category = make_category()
    make_product(category=category, code="A-1", name="Silk Frock")
    make_product(category=category, code="B-1", name="Lawn Kurta", status=ProductStatus.DRAFT)
    url = reverse("api_v1:admin:product-list")

    by_search = admin_client.get(url, {"q": "kurta"}).json()["results"]
    by_status = admin_client.get(url, {"status": "draft"}).json()["results"]
    everything = admin_client.get(url).json()["results"]

    assert [p["code"] for p in by_search] == ["B-1"]
    assert [p["code"] for p in by_status] == ["B-1"]
    assert {p["code"] for p in everything} == {"A-1", "B-1"}  # admin sees drafts too


def test_variant_sale_price_must_be_above_selling_price(admin_client):
    product = make_product(category=make_category())

    response = admin_client.post(
        reverse("api_v1:admin:variant-create", args=[product.pk]),
        {"sku": "X-M", "size": "M", "price_minor": 1_000_000, "compare_at_price_minor": 900_000},
        format="json",
    )

    assert response.status_code == 400
    assert "higher than the selling price" in response.json()["error"]["message"]


def test_same_size_cannot_be_added_twice(admin_client):
    product = make_product(category=make_category())
    make_variant(product=product, size="M")

    response = admin_client.post(
        reverse("api_v1:admin:variant-create", args=[product.pk]),
        {"sku": "OTHER-M", "size": "M", "price_minor": 1_000_000},
        format="json",
    )

    assert response.status_code in (400, 409)


def test_variant_price_can_be_edited(admin_client):
    variant = make_variant(product=make_product(category=make_category()), price_minor=1_000_000)

    response = admin_client.patch(
        reverse("api_v1:admin:variant-detail", args=[variant.pk]),
        {"price_minor": 1_500_000, "compare_at_price_minor": 2_000_000},
        format="json",
    )

    assert response.status_code == 200
    variant.refresh_from_db()
    assert (variant.price_minor, variant.compare_at_price_minor) == (1_500_000, 2_000_000)


def test_uploaded_photo_is_resized_converted_and_attached(admin_client):
    product = make_product(category=make_category())

    response = admin_client.post(
        reverse("api_v1:admin:image-upload", args=[product.pk]),
        {"image": make_upload(width=3000, height=4000), "alt_text": "Front view"},
        format="multipart",
    )

    assert response.status_code == 201
    image = ProductImage.objects.get()
    assert image.alt_text == "Front view"
    assert image.image.name.endswith(".webp")
    assert max(image.image.width, image.image.height) == 2000


@pytest.mark.parametrize(
    ("upload", "expected"),
    [
        (
            SimpleUploadedFile("notes.png", b"this is not an image", "image/png"),
            "not a valid image",
        ),
        (make_upload(width=200, height=200), "too small"),
    ],
)
def test_bad_uploads_are_rejected_with_a_clear_message(admin_client, upload, expected):
    product = make_product(category=make_category())

    response = admin_client.post(
        reverse("api_v1:admin:image-upload", args=[product.pk]),
        {"image": upload},
        format="multipart",
    )

    assert response.status_code == 400
    assert expected in response.json()["error"]["message"]
    assert ProductImage.objects.count() == 0


def test_gallery_can_be_reordered_and_first_photo_is_the_cover(admin_client):
    product = make_product(category=make_category())
    url = reverse("api_v1:admin:image-upload", args=[product.pk])
    for _ in range(3):
        admin_client.post(url, {"image": make_upload()}, format="multipart")
    ids = [image.pk for image in product.images.order_by("position")]

    response = admin_client.post(
        reverse("api_v1:admin:image-order", args=[product.pk]),
        {"image_ids": [ids[2], ids[0], ids[1]]},
        format="json",
    )

    assert [image["id"] for image in response.json()["images"]] == [ids[2], ids[0], ids[1]]


def test_reorder_must_list_every_photo(admin_client):
    product = make_product(category=make_category())
    admin_client.post(
        reverse("api_v1:admin:image-upload", args=[product.pk]),
        {"image": make_upload()},
        format="multipart",
    )

    response = admin_client.post(
        reverse("api_v1:admin:image-order", args=[product.pk]), {"image_ids": [999]}, format="json"
    )

    assert response.status_code == 404


def test_removing_a_photo_closes_the_gap_in_the_order(admin_client):
    product = make_product(category=make_category())
    url = reverse("api_v1:admin:image-upload", args=[product.pk])
    for _ in range(3):
        admin_client.post(url, {"image": make_upload()}, format="multipart")
    first = product.images.order_by("position").first()

    response = admin_client.delete(reverse("api_v1:admin:image-detail", args=[first.pk]))

    assert response.status_code == 200
    assert [image["position"] for image in response.json()["images"]] == [0, 1]


def test_deleting_a_product_hides_it_but_keeps_the_record(admin_client):
    product = make_product(category=make_category())

    response = admin_client.delete(reverse("api_v1:admin:product-detail", args=[product.pk]))

    assert response.status_code == 204
    assert not Product.objects.filter(pk=product.pk).exists()
    assert Product.all_objects.filter(pk=product.pk).exists()


def test_categories_can_be_created_nested_and_counted(admin_client):
    created = admin_client.post(
        reverse("api_v1:admin:category-list"), {"name": "Bridal Wear"}, format="json"
    )
    assert created.status_code == 201
    assert created.json()["slug"] == "bridal-wear"
    child = admin_client.post(
        reverse("api_v1:admin:category-list"),
        {"name": "Lehnga", "parent": created.json()["id"]},
        format="json",
    )
    make_product(category=make_category(name="x", slug="x"))

    listing = admin_client.get(reverse("api_v1:admin:category-list")).json()

    assert child.json()["parent_name"] == "Bridal Wear"
    assert {c["slug"] for c in listing} >= {"bridal-wear", "lehnga"}


def test_changes_refresh_the_websites_cached_page(
    admin_client, settings, monkeypatch, django_capture_on_commit_callbacks
):
    settings.REVALIDATE_SECRET = "secret"
    sent = []
    monkeypatch.setattr("apps.core.tasks.revalidate_storefront_tags.delay", sent.append)
    product = make_product(category=make_category(), slug="rose-frock")

    with django_capture_on_commit_callbacks(execute=True):
        admin_client.patch(
            reverse("api_v1:admin:product-detail", args=[product.pk]),
            {"name": "Renamed"},
            format="json",
        )

    assert ["product:rose-frock", "products"] in sent


def test_changes_made_outside_the_dashboard_also_refresh_the_cache(
    settings, monkeypatch, django_capture_on_commit_callbacks
):
    """Django admin edits, scripts and imports must not leave the shop showing stale pages."""
    settings.REVALIDATE_SECRET = "secret"
    sent = []
    monkeypatch.setattr("apps.core.tasks.revalidate_storefront_tags.delay", sent.append)
    category = make_category(name="Pret")
    product = make_product(category=category, code="Z-1", slug="z-1")

    with django_capture_on_commit_callbacks(execute=True):
        product.name = "Renamed in the Django admin"
        product.save()
        category.name = "Pret Wear"
        category.save()
        make_variant(product=product)

    assert ["product:z-1", "products"] in sent
    assert ["categories", "products"] in sent
