"""Read queries for the accounts domain."""

from django.db.models import QuerySet

from .models import Address, User


def get_user_by_email(*, email: str) -> User | None:
    return User.objects.filter(email__iexact=email).first()


def list_addresses_for_user(*, user: User) -> QuerySet[Address]:
    return Address.objects.filter(user=user)


def get_address_for_user(*, user: User, address_id: int) -> Address | None:
    return Address.objects.filter(user=user, pk=address_id).first()
