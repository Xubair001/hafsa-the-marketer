from rest_framework import serializers

from .models import Review


class ReviewOutputSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ("id", "author_name", "rating", "title", "body", "created_at")
        read_only_fields = fields


class ReviewInputSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    title = serializers.CharField(max_length=100, required=False, allow_blank=True)
    body = serializers.CharField(min_length=10, max_length=2000)
    # Hidden field real shoppers never see; bots that fill every field give themselves away.
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    def validate_website(self, value: str) -> str:
        if value:
            raise serializers.ValidationError("We could not save this review.")
        return value
