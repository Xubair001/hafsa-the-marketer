"""Thin HTTP layer for checkout and order lookup."""

import uuid

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cart.views import find_cart

from . import selectors, services
from .exceptions import EmptyCartError, OrderNotFoundError
from .serializers import (
    CheckoutInputSerializer,
    OrderDetailSerializer,
    OrderInvoiceSerializer,
    OrderSummarySerializer,
    TrackingLookupSerializer,
)


class OrderListCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "checkout"

    @extend_schema(responses={200: OrderSummarySerializer(many=True)})
    def get(self, request: Request) -> Response:
        if not request.user.is_authenticated:
            raise NotAuthenticated()
        orders = selectors.list_orders_for_user(user=request.user)
        return Response(OrderSummarySerializer(orders, many=True).data)

    @extend_schema(request=CheckoutInputSerializer, responses={201: OrderDetailSerializer})
    def post(self, request: Request) -> Response:
        # Buying needs an account, so every order belongs to a customer who can see its history.
        if not request.user.is_authenticated:
            raise NotAuthenticated("Please sign in or create an account to place an order.")
        serializer = CheckoutInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        cart = find_cart(request)
        if cart is None:
            raise EmptyCartError("Your bag is empty.")

        order = services.place_order(
            cart=cart,
            user=request.user,
            customer=services.CustomerDetails(
                email=data["email"], phone_number=data["phone_number"]
            ),
            address=services.DeliveryAddress(
                recipient_name=data["recipient_name"],
                line_1=data["line_1"],
                line_2=data["line_2"],
                city=data["city"],
                state_or_province=data["state_or_province"],
                postal_code=data["postal_code"],
                country_code=data["country_code"],
            ),
            payment_method=data["payment_method"],
            customer_note=data["customer_note"],
        )
        return Response(OrderDetailSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: OrderDetailSerializer})
    def get(self, request: Request, public_id: uuid.UUID) -> Response:
        order = selectors.get_order_by_public_id(public_id=public_id)
        if order is None:
            raise OrderNotFoundError("We could not find that order.")
        return Response(OrderDetailSerializer(order).data)


class OrderInvoiceView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: OrderInvoiceSerializer})
    def get(self, request: Request, public_id: uuid.UUID) -> Response:
        order = selectors.get_order_by_public_id(public_id=public_id)
        if order is None:
            raise OrderNotFoundError("We could not find that order.")
        return Response(OrderInvoiceSerializer(order).data)


class OrderTrackingLookupView(APIView):
    """Guests find their order from the number and email in their confirmation message."""

    permission_classes = [AllowAny]
    throttle_scope = "lookup"

    @extend_schema(request=TrackingLookupSerializer, responses={200: OrderDetailSerializer})
    def post(self, request: Request) -> Response:
        serializer = TrackingLookupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = selectors.find_order_by_number_and_email(
            order_number=serializer.validated_data["order_number"],
            email=serializer.validated_data["email"],
        )
        if order is None:
            raise OrderNotFoundError(
                "We could not find an order with that number and email. "
                "Please check both and try again."
            )
        return Response(OrderDetailSerializer(order).data)
