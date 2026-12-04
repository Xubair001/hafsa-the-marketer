"""Read queries for the accounts domain."""

from django.db.models import QuerySet

from .models import Address, User


def get_user_by_email(*, email: str) -> User | None:
    return User.objects.filter(email__iexact=email).first()


def list_addresses_for_user(*, user: User) -> QuerySet[Address]:
    return Address.objects.filter(user=user)


def get_address_for_user(*, user: User, address_id: int) -> Address | None:
    return Address.objects.filter(user=user, pk=address_id).first()


def list_team() -> QuerySet[User]:
    """Everyone who can sign in to the admin area, owners first."""
    return User.objects.filter(is_staff=True).order_by("-is_active", "email")


def get_team_member(*, user_id: int) -> User | None:
    return User.objects.filter(is_staff=True, pk=user_id).first()
