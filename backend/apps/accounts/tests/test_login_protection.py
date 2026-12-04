import pytest
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.tests.factories import make_user

pytestmark = pytest.mark.django_db
PASSWORD = "Str0ng-Passw0rd!"


@pytest.fixture(autouse=True)
def clean_counters():
    cache.clear()


def login(email: str, password: str):
    return APIClient().post(
        reverse("api_v1:accounts:login"), {"email": email, "password": password}, format="json"
    )


def test_five_wrong_passwords_lock_the_account_for_a_while_even_for_the_right_one():
    make_user(email="victim@example.com", password=PASSWORD)

    for _ in range(5):
        assert login("victim@example.com", "wrong-password").status_code == 400

    locked = login("victim@example.com", PASSWORD)
    assert locked.status_code == 429
    assert locked.json()["error"]["code"] == "too_many_attempts"


def test_a_successful_sign_in_clears_earlier_mistakes():
    make_user(email="forgetful@example.com", password=PASSWORD)
    for _ in range(4):
        login("forgetful@example.com", "nope")

    assert login("forgetful@example.com", PASSWORD).status_code == 200
    for _ in range(4):  # the counter started again from zero
        assert login("forgetful@example.com", "nope").status_code == 400


def test_mistakes_on_one_email_do_not_lock_another():
    make_user(email="a@example.com", password=PASSWORD)
    make_user(email="b@example.com", password=PASSWORD)
    for _ in range(6):
        login("a@example.com", "nope")

    assert login("b@example.com", PASSWORD).status_code == 200


def test_the_lock_ignores_capital_letters_in_the_email():
    make_user(email="case@example.com", password=PASSWORD)
    for _ in range(5):
        login("CASE@example.com", "nope")

    assert login("case@example.com", PASSWORD).status_code == 429


def test_sign_up_with_the_hidden_field_filled_is_refused():
    response = APIClient().post(
        reverse("api_v1:accounts:register"),
        {"email": "bot@example.com", "password": PASSWORD, "website": "http://spam.example"},
        format="json",
    )

    assert response.status_code == 400
    assert "website" in response.json()["error"]["details"]


def test_sign_up_without_the_hidden_field_still_works():
    response = APIClient().post(
        reverse("api_v1:accounts:register"),
        {"email": "real@example.com", "password": PASSWORD, "website": ""},
        format="json",
    )

    assert response.status_code == 201
