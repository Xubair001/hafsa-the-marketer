import re

import pytest
from django.core import mail
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user

pytestmark = pytest.mark.django_db
OLD = "Str0ng-Passw0rd!"
NEW = "Another-Str0ng-One!"


@pytest.fixture(autouse=True)
def clean_counters():
    cache.clear()


def ask(email: str, capture):
    with capture(execute=True):
        return APIClient().post(
            reverse("api_v1:accounts:password-reset"), {"email": email}, format="json"
        )


def confirm(uid: str, token: str, password: str = NEW):
    return APIClient().post(
        reverse("api_v1:accounts:password-reset-confirm"),
        {"uid": uid, "token": token, "password": password},
        format="json",
    )


def link_parts() -> tuple[str, str]:
    body = mail.outbox[-1].body
    match = re.search(r"uid=([^&\s]+)&token=([^\s]+)", body)
    assert match
    return match.group(1), match.group(2)


def login(email: str, password: str):
    return APIClient().post(
        reverse("api_v1:accounts:login"), {"email": email, "password": password}, format="json"
    )


def test_known_email_gets_a_link_and_can_set_a_new_password(django_capture_on_commit_callbacks):
    make_user(email="a@example.com", password=OLD)

    assert ask("a@example.com", django_capture_on_commit_callbacks).status_code == 204
    assert [m.to for m in mail.outbox] == [["a@example.com"]]
    uid, token = link_parts()

    assert confirm(uid, token).status_code == 204
    assert login("a@example.com", NEW).status_code == 200
    assert login("a@example.com", OLD).status_code == 400


def test_unknown_email_looks_identical_and_sends_nothing(django_capture_on_commit_callbacks):
    response = ask("nobody@example.com", django_capture_on_commit_callbacks)

    assert response.status_code == 204
    assert mail.outbox == []


def test_a_link_works_only_once(django_capture_on_commit_callbacks):
    make_user(email="a@example.com", password=OLD)
    ask("a@example.com", django_capture_on_commit_callbacks)
    uid, token = link_parts()

    assert confirm(uid, token).status_code == 204
    again = confirm(uid, token, "Yet-Another-Str0ng-1!")

    assert again.status_code == 400
    assert again.json()["error"]["code"] == "invalid_reset_link"


def test_tampered_link_and_weak_password_are_refused(django_capture_on_commit_callbacks):
    make_user(email="a@example.com", password=OLD)
    ask("a@example.com", django_capture_on_commit_callbacks)
    uid, token = link_parts()

    assert confirm(uid, token + "x").status_code == 400
    assert confirm("garbage", token).status_code == 400
    assert confirm(uid, token, "123").status_code == 400
    assert login("a@example.com", OLD).status_code == 200  # nothing changed


def test_reset_lifts_a_sign_in_lock(django_capture_on_commit_callbacks):
    make_user(email="a@example.com", password=OLD)
    for _ in range(5):
        login("a@example.com", "wrong")
    assert login("a@example.com", OLD).status_code == 429
    ask("a@example.com", django_capture_on_commit_callbacks)

    confirm(*link_parts())

    assert login("a@example.com", NEW).status_code == 200
