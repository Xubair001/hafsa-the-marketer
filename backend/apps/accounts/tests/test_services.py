import pytest

from apps.accounts import services
from apps.accounts.exceptions import EmailAlreadyRegisteredError, InvalidCredentialsError
from apps.accounts.models import Address
from apps.core.exceptions import NotFoundError

from .factories import make_address, make_user

pytestmark = pytest.mark.django_db

ADDRESS_FIELDS = {
    "recipient_name": "Hafsa Customer",
    "phone_number": "+923001234567",
    "line_1": "12 Garden Road",
    "city": "Faisalabad",
}


def test_register_user_normalises_email_and_hashes_password():
    user = services.register_user(email="New@Example.com", password="Str0ng-Passw0rd!")

    assert user.email == "new@example.com"
    assert user.check_password("Str0ng-Passw0rd!")


def test_register_user_rejects_duplicate_email_case_insensitively():
    make_user(email="taken@example.com")

    with pytest.raises(EmailAlreadyRegisteredError):
        services.register_user(email="TAKEN@example.com", password="Str0ng-Passw0rd!")


def test_verify_credentials_returns_user_for_valid_login():
    user = make_user()

    assert (
        services.verify_credentials(email="customer@example.com", password="Str0ng-Passw0rd!")
        == user
    )


@pytest.mark.parametrize("password", ["wrong-password", ""])
def test_verify_credentials_rejects_bad_password(password):
    make_user()

    with pytest.raises(InvalidCredentialsError):
        services.verify_credentials(email="customer@example.com", password=password)


def test_verify_credentials_rejects_inactive_user():
    make_user(is_active=False)

    with pytest.raises(InvalidCredentialsError):
        services.verify_credentials(email="customer@example.com", password="Str0ng-Passw0rd!")


def test_first_address_becomes_default():
    user = make_user()

    address = services.add_address(user=user, **ADDRESS_FIELDS)

    assert address.is_default is True


def test_new_default_address_replaces_previous_default():
    user = make_user()
    first = services.add_address(user=user, **ADDRESS_FIELDS)

    second = services.add_address(user=user, is_default=True, **ADDRESS_FIELDS)

    first.refresh_from_db()
    assert (first.is_default, second.is_default) == (False, True)


def test_deleting_default_address_promotes_another():
    user = make_user()
    default = services.add_address(user=user, **ADDRESS_FIELDS)
    other = make_address(user=user)

    services.delete_address(user=user, address_id=default.pk)

    other.refresh_from_db()
    assert other.is_default is True


def test_user_cannot_change_another_users_address():
    owner = make_user(email="owner@example.com")
    intruder = make_user(email="intruder@example.com")
    address = make_address(user=owner)

    with pytest.raises(NotFoundError):
        services.update_address(user=intruder, address_id=address.pk, city="Lahore")

    assert Address.objects.get(pk=address.pk).city == "Faisalabad"
