from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.core.validators import RegexValidator
from django.db import models

from apps.core.models import TimeStampedModel, UuidModel

from .managers import UserManager

phone_number_validator = RegexValidator(
    regex=r"^\+?[1-9]\d{7,14}$",
    message="Enter a valid phone number, digits only, with an optional leading +.",
)


class StaffRole(models.TextChoices):
    """What a team member may do. Customers have no role."""

    OWNER = "owner", "Owner"
    MANAGER = "manager", "Manager"
    STAFF = "staff", "Staff"


# A higher number can do everything a lower one can.
ROLE_RANK = {StaffRole.STAFF: 1, StaffRole.MANAGER: 2, StaffRole.OWNER: 3}


class User(UuidModel, TimeStampedModel, AbstractBaseUser, PermissionsMixin):
    """A customer or staff member. Signs in with email and password."""

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True)
    phone_number = models.CharField(
        max_length=16,
        unique=True,
        null=True,
        blank=True,
        validators=[phone_number_validator],
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    staff_role = models.CharField(max_length=10, choices=StaffRole.choices, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []

    class Meta:
        ordering = ["-created_at"]

    @property
    def role_rank(self) -> int:
        """0 for customers; no stored role means plain staff; superusers count as owner."""
        if not self.is_staff:
            return 0
        if self.is_superuser:
            return ROLE_RANK[StaffRole.OWNER]
        return ROLE_RANK.get(self.staff_role, ROLE_RANK[StaffRole.STAFF])

    def has_role(self, role: str) -> bool:
        return self.role_rank >= ROLE_RANK[StaffRole(role)]

    def __str__(self) -> str:
        return self.email
