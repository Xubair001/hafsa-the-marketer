from rest_framework import serializers

from apps.accounts.models.user import phone_number_validator

from .models import ContactMessage


class ContactInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    phone_number = serializers.CharField(
        max_length=16, required=False, allow_blank=True, validators=[phone_number_validator]
    )
    message = serializers.CharField(min_length=10, max_length=2000)
    # Hidden field real visitors never see. Bots that fill every field give themselves away.
    website = serializers.CharField(required=False, allow_blank=True, max_length=200)


class AdminMessageSerializer(serializers.ModelSerializer):
    resolved_by_email = serializers.CharField(
        source="resolved_by.email", default=None, read_only=True
    )

    class Meta:
        model = ContactMessage
        fields = (
            "id",
            "name",
            "email",
            "phone_number",
            "message",
            "is_resolved",
            "resolved_at",
            "resolved_by_email",
            "created_at",
        )
        read_only_fields = fields


class ResolveInputSerializer(serializers.Serializer):
    resolved = serializers.BooleanField()
