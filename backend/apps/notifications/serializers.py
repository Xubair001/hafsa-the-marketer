from rest_framework import serializers


class StockAlertInputSerializer(serializers.Serializer):
    variant_id = serializers.IntegerField(min_value=1)
    email = serializers.EmailField()


class StockAlertSavedSerializer(serializers.Serializer):
    message = serializers.CharField()
