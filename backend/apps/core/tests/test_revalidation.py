import json
import urllib.error

import pytest

from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.core import revalidation
from apps.inventory import services as inventory_services
from apps.inventory.tests.factories import make_location


def test_refresh_is_skipped_when_no_secret_is_configured(settings, monkeypatch):
    settings.REVALIDATE_SECRET = ""
    calls = []
    monkeypatch.setattr("apps.core.tasks.revalidate_storefront_tags.delay", calls.append)

    revalidation.request_storefront_refresh(["product:x"])

    assert calls == []


@pytest.mark.django_db
def test_stock_changes_refresh_that_products_page(
    settings, monkeypatch, django_capture_on_commit_callbacks
):
    settings.REVALIDATE_SECRET = "secret"
    sent = []
    monkeypatch.setattr("apps.core.tasks.revalidate_storefront_tags.delay", sent.append)
    variant = make_variant(product=make_product(category=make_category(), slug="silk-frock"))
    location = make_location()

    with django_capture_on_commit_callbacks(execute=True):
        inventory_services.receive_stock(variant_id=variant.pk, location=location, quantity=3)
        inventory_services.reserve_stock(variant_id=variant.pk, quantity=1, reference="cart-1")

    assert sent
    assert all(tags == ["product:silk-frock"] for tags in sent)


def test_posting_sends_the_secret_and_tags(settings, monkeypatch):
    settings.REVALIDATE_SECRET = "s3cret"
    settings.FRONTEND_URL = "http://site.test"
    captured = {}

    class FakeResponse:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        captured["secret"] = request.headers["X-revalidate-secret"]
        captured["body"] = json.loads(request.data)
        return FakeResponse()

    monkeypatch.setattr("urllib.request.urlopen", fake_urlopen)

    assert revalidation.post_revalidation(["product:a"]) is True
    assert captured == {
        "url": "http://site.test/api/revalidate",
        "secret": "s3cret",
        "body": {"tags": ["product:a"]},
    }


def test_a_down_website_never_raises(settings, monkeypatch):
    settings.REVALIDATE_SECRET = "s3cret"

    def refuse(request, timeout):
        raise urllib.error.URLError("connection refused")

    monkeypatch.setattr("urllib.request.urlopen", refuse)

    assert revalidation.post_revalidation(["product:a"]) is False
