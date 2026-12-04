from rest_framework import serializers

from apps.accounts.models.user import phone_number_validator

from .models import Banner, ContactMessage, PageContent, Redirect
from .site_pages import EDITABLE_PAGES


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


class BannerSerializer(serializers.ModelSerializer):
    """What the website shows (public) and what the owner edits (admin)."""

    image = serializers.SerializerMethodField()

    def get_image(self, banner: Banner) -> str | None:
        if not banner.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(banner.image.url) if request else banner.image.url

    class Meta:
        model = Banner
        fields = (
            "id",
            "placement",
            "eyebrow",
            "heading",
            "text",
            "button_label",
            "button_url",
            "image",
            "is_active",
            "sort_order",
        )
        read_only_fields = fields


class BannerInputSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(required=False)
    remove_image = serializers.BooleanField(required=False, default=False, write_only=True)

    class Meta:
        model = Banner
        fields = (
            "placement",
            "eyebrow",
            "heading",
            "text",
            "button_label",
            "button_url",
            "image",
            "remove_image",
            "is_active",
            "sort_order",
        )

    def validate_button_url(self, value: str) -> str:
        value = value.strip()
        # Only addresses inside this website, or full web links: never scripts.
        if value and not (value.startswith(("/", "https://", "http://"))):
            raise serializers.ValidationError("Start the link with / or https://")
        return value


class PageContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PageContent
        fields = ("slug", "title", "description", "body", "updated_at")
        read_only_fields = fields


class PageContentInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    description = serializers.CharField(max_length=240, required=False, allow_blank=True)
    body = serializers.CharField(max_length=20000)


class EditablePageSerializer(serializers.Serializer):
    slug = serializers.SlugField()
    default_title = serializers.CharField()
    customised = serializers.BooleanField()


def editable_page_rows(customised_slugs: set[str]) -> list[dict]:
    return [
        {"slug": slug, "default_title": title, "customised": slug in customised_slugs}
        for slug, title in EDITABLE_PAGES.items()
    ]


class RedirectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Redirect
        fields = ("id", "from_path", "to_path", "is_permanent", "created_at")
        read_only_fields = fields


class RedirectInputSerializer(serializers.Serializer):
    from_path = serializers.CharField(max_length=300)
    to_path = serializers.CharField(max_length=300)
    is_permanent = serializers.BooleanField(required=False, default=True)


class RedirectLookupSerializer(serializers.Serializer):
    to_path = serializers.CharField()
    is_permanent = serializers.BooleanField()
