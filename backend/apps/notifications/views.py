"""Thin HTTP layer for the Notify Me form."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .serializers import StockAlertInputSerializer, StockAlertSavedSerializer


class StockAlertCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "lookup"

    @extend_schema(request=StockAlertInputSerializer, responses={201: StockAlertSavedSerializer})
    def post(self, request: Request) -> Response:
        serializer = StockAlertInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.subscribe(**serializer.validated_data)
        return Response(
            {"message": "Thank you. We will email you when this size is back."},
            status=status.HTTP_201_CREATED,
        )
