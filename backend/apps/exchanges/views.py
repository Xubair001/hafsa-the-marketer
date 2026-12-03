"""Thin HTTP layer for customer exchange requests."""

import uuid

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.exceptions import OrderNotFoundError
from apps.orders.selectors import get_order_by_public_id

from . import selectors, services
from .serializers import (
    ExchangeCreateSerializer,
    ExchangeOptionsSerializer,
    ExchangeSerializer,
)


class ExchangeOptionsView(APIView):
    """What this order can exchange. Like the order page itself, the unguessable link is the key."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: ExchangeOptionsSerializer})
    def get(self, request: Request, public_id: uuid.UUID) -> Response:
        order = get_order_by_public_id(public_id=public_id)
        if order is None:
            raise OrderNotFoundError("We could not find that order.")
        options = selectors.build_exchange_options(order=order)
        options["requests"] = selectors.list_for_order(order=order)
        return Response(ExchangeOptionsSerializer(options).data)


class ExchangeCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "lookup"

    @extend_schema(request=ExchangeCreateSerializer, responses={201: ExchangeSerializer})
    def post(self, request: Request) -> Response:
        serializer = ExchangeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        order = selectors.find_order_for_customer(
            public_id=data["order"], user=request.user, email=data["email"]
        )
        if order is None:
            raise OrderNotFoundError(
                "We could not confirm that order. Check the email you ordered with."
            )
        exchange = services.request_exchange(
            order=order,
            order_item_id=data["item_id"],
            requested_size=data["requested_size"],
            reason=data["reason"],
            note=data["note"],
        )
        exchange = selectors.list_for_order(order=order).get(pk=exchange.pk)
        return Response(ExchangeSerializer(exchange).data, status=status.HTTP_201_CREATED)
