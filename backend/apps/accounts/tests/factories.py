"""Small helpers for creating test data."""

from apps.accounts.models import Address, User


def make_user(
    *, email: str = "customer@example.com", password: str = "Str0ng-Passw0rd!", **fields
) -> User:
    return User.objects.create_user(email=email, password=password, **fields)


def make_address(*, user: User, **overrides) -> Address:
    values = {
        "recipient_name": "Hafsa Customer",
        "phone_number": "+923001234567",
        "line_1": "12 Garden Road",
        "city": "Faisalabad",
    }
    values.update(overrides)
    return Address.objects.create(user=user, **values)
