"""Write use cases for the accounts domain. Views call these; they own the transactions."""

from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from apps.core.exceptions import NotFoundError

from . import selectors
from .exceptions import (
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    InvalidResetLinkError,
    TeamChangeNotAllowedError,
    TooManyLoginAttemptsError,
)
from .models import Address, User
from .models.user import StaffRole
from .tasks import send_password_reset_email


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


MAX_FAILED_LOGINS = 5
LOGIN_LOCK_SECONDS = 15 * 60


def _failures_key(email: str) -> str:
    return f"login-failures:{email.strip().lower()}"


def verify_credentials(*, email: str, password: str) -> User:
    """Return the active user for valid credentials, otherwise raise InvalidCredentialsError.

    After five wrong passwords for one email, further tries are refused for 15 minutes, even if
    the next one is right. That makes guessing a password from one or many machines impractical.
    """
    key = _failures_key(email)
    if cache.get(key, 0) >= MAX_FAILED_LOGINS:
        raise TooManyLoginAttemptsError(
            "Too many failed attempts. Please wait 15 minutes, or reset your password."
        )
    user = authenticate(username=email.lower(), password=password)
    if user is None or not user.is_active:
        try:
            cache.incr(key)
        except ValueError:  # first failure: start the counter and its 15-minute window
            cache.set(key, 1, LOGIN_LOCK_SECONDS)
        raise InvalidCredentialsError("Email or password is incorrect.")
    cache.delete(key)
    return user


def request_password_reset(*, email: str) -> None:
    """Email a reset link if the address belongs to an active account; say nothing either way."""
    user = selectors.get_user_by_email(email=email)
    if user is None or not user.is_active:
        return
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    transaction.on_commit(lambda: send_password_reset_email.delay(user.pk, uid, token))


def reset_password(*, uid: str, token: str, password: str) -> None:
    """Set a new password from an emailed link. The token dies once the password changes."""
    try:
        user = User.objects.filter(pk=urlsafe_base64_decode(uid).decode(), is_active=True).first()
    except (ValueError, TypeError, OverflowError, UnicodeDecodeError):
        user = None
    if user is None or not default_token_generator.check_token(user, token):
        raise InvalidResetLinkError("This reset link is invalid or has expired.")
    user.set_password(password)
    user.save(update_fields=["password"])
    cache.delete(_failures_key(user.email))  # a reset also lifts any sign-in lock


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


def _active_owner_count() -> int:
    return User.objects.filter(is_staff=True, is_active=True, staff_role=StaffRole.OWNER).count()


@transaction.atomic
def add_team_member(*, email: str, password: str, role: str, full_name: str = "") -> User:
    """Give someone a team login. An existing customer account with that email is promoted."""
    existing = selectors.get_user_by_email(email=email)
    if existing is not None and existing.is_staff:
        raise EmailAlreadyRegisteredError("That person is already on the team.")
    if existing is not None:
        existing.is_staff = True
        existing.staff_role = role
        existing.is_active = True
        if full_name:
            existing.full_name = full_name
        existing.set_password(password)
        existing.save()
        return existing
    return User.objects.create_user(
        email=email, password=password, full_name=full_name, is_staff=True, staff_role=role
    )


@transaction.atomic
def update_team_member(
    *, member: User, acting: User, role: str | None = None, is_active: bool | None = None
) -> User:
    """Change someone's role or switch their access off. The business must keep an owner."""
    if member.pk == acting.pk and (
        (role is not None and role != member.staff_role) or is_active is False
    ):
        raise TeamChangeNotAllowedError("You cannot change your own role or switch yourself off.")
    losing_owner = (
        member.staff_role == StaffRole.OWNER
        and member.is_active
        and ((role is not None and role != StaffRole.OWNER) or is_active is False)
    )
    if losing_owner and _active_owner_count() <= 1:
        raise TeamChangeNotAllowedError("The business must always keep at least one owner.")
    if role is not None:
        member.staff_role = role
    if is_active is not None:
        member.is_active = is_active
    member.save(update_fields=["staff_role", "is_active", "updated_at"])
    return member
