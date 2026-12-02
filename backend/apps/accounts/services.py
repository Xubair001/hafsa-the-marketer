"""Write use cases for the accounts domain. Views call these; they own the transactions."""

from django.contrib.auth import authenticate
from django.db import IntegrityError, transaction

from apps.core.exceptions import NotFoundError

from . import selectors
from .exceptions import EmailAlreadyRegisteredError, InvalidCredentialsError
from .models import Address, User


def register_user(
    *, email: str, password: str, full_name: str = "", phone_number: str | None = None
) -> User:
    """Create a customer account. Raises EmailAlreadyRegisteredError if the email is taken."""
    if selectors.get_user_by_email(email=email):
        raise EmailAlreadyRegisteredError("An account with this email already exists.")
    try:
        return User.objects.create_user(
            email=email, password=password, full_name=full_name, phone_number=phone_number
        )
    except IntegrityError as error:
        # Lost a race on the unique email or phone number constraint.
        raise EmailAlreadyRegisteredError(
            "An account with these details already exists."
        ) from error


def verify_credentials(*, email: str, password: str) -> User:
    """Return the active user for valid credentials, otherwise raise InvalidCredentialsError."""
    user = authenticate(username=email.lower(), password=password)
    if user is None or not user.is_active:
        raise InvalidCredentialsError("Email or password is incorrect.")
    return user


def update_profile(
    *, user: User, full_name: str | None = None, phone_number: str | None = None
) -> User:
    update_fields: list[str] = []
    if full_name is not None:
        user.full_name = full_name
        update_fields.append("full_name")
    if phone_number is not None:
        user.phone_number = phone_number or None
        update_fields.append("phone_number")
    if update_fields:
        user.save(update_fields=[*update_fields, "updated_at"])
    return user


@transaction.atomic
def add_address(*, user: User, is_default: bool = False, **fields) -> Address:
    """Save an address. The user's first address, or one flagged default, becomes the default."""
    make_default = is_default or not selectors.list_addresses_for_user(user=user).exists()
    if make_default:
        Address.objects.filter(user=user, is_default=True).update(is_default=False)
    return Address.objects.create(user=user, is_default=make_default, **fields)


@transaction.atomic
def update_address(
    *, user: User, address_id: int, is_default: bool | None = None, **fields
) -> Address:
    address = selectors.get_address_for_user(user=user, address_id=address_id)
    if address is None:
        raise NotFoundError("Address not found.")
    if is_default:
        Address.objects.filter(user=user, is_default=True).exclude(pk=address.pk).update(
            is_default=False
        )
        address.is_default = True
    for field_name, value in fields.items():
        setattr(address, field_name, value)
    address.save()
    return address


@transaction.atomic
def delete_address(*, user: User, address_id: int) -> None:
    address = selectors.get_address_for_user(user=user, address_id=address_id)
    if address is None:
        raise NotFoundError("Address not found.")
    was_default = address.is_default
    address.delete()
    if was_default:
        replacement = selectors.list_addresses_for_user(user=user).first()
        if replacement:
            replacement.is_default = True
            replacement.save(update_fields=["is_default", "updated_at"])
