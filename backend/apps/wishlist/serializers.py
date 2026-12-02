from rest_framework import serializers


class AddToWishlistSerializer(serializers.Serializer):
    product = serializers.UUIDField()
