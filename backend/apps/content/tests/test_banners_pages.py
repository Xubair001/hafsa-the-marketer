import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user
from apps.content.models import Banner

pytestmark = pytest.mark.django_db


def team(role: str) -> APIClient:
    client = APIClient()
    client.force_authenticate(
        make_user(email=f"{role}@example.com", is_staff=True, staff_role=role)
    )
    return client


BANNER = {
    "placement": "hero",
    "heading": "Eid collection",
    "text": "Fresh arrivals",
    "button_label": "Shop now",
    "button_url": "/collections/all",
}


def test_a_manager_can_add_edit_and_remove_a_banner_and_visitors_see_the_active_ones():
    manager = team("manager")

    created = manager.post(reverse("api_v1:admin:banner-list"), BANNER, format="json")
    assert created.status_code == 201
    banner_id = created.json()["id"]

    shown = APIClient().get(reverse("api_v1:content:banners")).json()
    assert [b["heading"] for b in shown] == ["Eid collection"]

    manager.patch(
        reverse("api_v1:admin:banner-detail", args=[banner_id]), {"is_active": False}, format="json"
    )
    assert APIClient().get(reverse("api_v1:content:banners")).json() == []

    removed = manager.delete(reverse("api_v1:admin:banner-detail", args=[banner_id]))
    assert removed.status_code == 204
    assert Banner.objects.count() == 0


def test_a_banner_link_cannot_be_a_script():
    response = team("manager").post(
        reverse("api_v1:admin:banner-list"),
        {**BANNER, "button_url": "javascript:alert(1)"},
        format="json",
    )

    assert response.status_code == 400
    assert "button_url" in response.json()["error"]["details"]


def test_staff_cannot_change_banners_or_pages():
    staff = team("staff")

    assert staff.post(reverse("api_v1:admin:banner-list"), BANNER, format="json").status_code == 403
    put = staff.put(
        reverse("api_v1:admin:site-page-detail", args=["about"]),
        {"title": "x", "body": "y"},
        format="json",
    )
    assert put.status_code == 403


def test_a_page_can_be_rewritten_then_reverted_to_the_built_in_text():
    manager = team("manager")
    url = reverse("api_v1:admin:site-page-detail", args=["about"])
    assert APIClient().get(reverse("api_v1:content:site-page", args=["about"])).status_code == 404

    saved = manager.put(
        url,
        {"title": "Our story", "description": "Who we are", "body": "## Hello\n\nText"},
        format="json",
    )
    assert saved.status_code == 200
    public = APIClient().get(reverse("api_v1:content:site-page", args=["about"]))
    assert public.json()["title"] == "Our story"

    manager.delete(url)
    assert APIClient().get(reverse("api_v1:content:site-page", args=["about"])).status_code == 404


def test_only_the_known_information_pages_can_be_edited():
    response = team("manager").put(
        reverse("api_v1:admin:site-page-detail", args=["something-else"]),
        {"title": "x", "body": "y"},
        format="json",
    )

    assert response.status_code == 404


def test_the_page_list_says_which_are_customised():
    manager = team("manager")
    manager.put(
        reverse("api_v1:admin:site-page-detail", args=["terms"]),
        {"title": "Terms", "body": "Text"},
        format="json",
    )

    rows = {row["slug"]: row for row in manager.get(reverse("api_v1:admin:site-page-list")).json()}

    assert rows["terms"]["customised"] is True
    assert rows["about"]["customised"] is False
