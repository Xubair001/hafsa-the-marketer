"""Input validation and output shapes for the accounts API. No business logic here."""

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Address, User
from .models.user import phone_number_validator


class RegisterInputSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone_number = serializers.CharField(
        max_length=16, required=False, allow_null=True, validators=[phone_number_validator]
    )
    # Hidden field real visitors never see. Bots that fill every field give themselves away.
    website = serializers.CharField(
        required=False, allow_blank=True, max_length=200, write_only=True
    )

    def validate_website(self, value: str) -> str:
        if value:
            raise serializers.ValidationError("We could not create this account.")
        return value

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value


class LoginInputSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=128)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value


class UserOutputSerializer(serializers.ModelSerializer):
    staff_role = serializers.SerializerMethodField()

    def get_staff_role(self, user: User) -> str:
        """The role that applies: empty for customers, owner for superusers, else as stored."""
        if not user.is_staff:
            return ""
        if user.is_superuser:
            return "owner"
        return user.staff_role or "staff"

    class Meta:
        model = User
        fields = ("public_id", "email", "full_name", "phone_number", "is_staff", "staff_role")
        read_only_fields = fields


class ProfileUpdateInputSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone_number = serializers.CharField(
        max_length=16,
        required=False,
        allow_null=True,
        allow_blank=True,
        validators=[phone_number_validator],
    )


class AddressOutputSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = (
            "id",
            "label",
            "recipient_name",
            "phone_number",
            "line_1",
            "line_2",
            "city",
            "state_or_province",
            "postal_code",
            "country_code",
            "is_default",
        )
        read_only_fields = fields


class AddressInputSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=50, required=False, allow_blank=True)
    recipient_name = serializers.CharField(max_length=150)
    phone_number = serializers.CharField(max_length=16, validators=[phone_number_validator])
    line_1 = serializers.CharField(max_length=255)
    line_2 = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100)
    state_or_province = serializers.CharField(max_length=100, required=False, allow_blank=True)
    postal_code = serializers.CharField(max_length=20, required=False, allow_blank=True)
    country_code = serializers.RegexField(r"^[A-Z]{2}$", required=False)
    is_default = serializers.BooleanField(required=False)
