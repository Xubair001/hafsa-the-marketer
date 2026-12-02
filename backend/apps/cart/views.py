"""Thin HTTP layer for the shopping bag."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from . import selectors, services
from .models import Cart
from .serializers import AddItemInputSerializer, CartSerializer, UpdateItemInputSerializer


def resolve_cart(request: Request) -> Cart:
    """The signed-in customer's cart, or the guest cart tied to this browser session."""
    if request.user.is_authenticated:
        return services.get_or_create_cart(user=request.user)
    if not request.session.session_key:
        request.session.create()
    return services.get_or_create_cart(session_key=request.session.session_key)


def cart_response(
    request: Request, cart: Cart, *, status_code: int = status.HTTP_200_OK
) -> Response:
    summary = selectors.build_cart_summary(cart=cart)
    return Response(CartSerializer.for_summary(summary, request=request).data, status=status_code)


class CartView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: CartSerializer})
    def get(self, request: Request) -> Response:
        return cart_response(request, resolve_cart(request))


class CartItemListView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=AddItemInputSerializer, responses={201: CartSerializer})
    def post(self, request: Request) -> Response:
        serializer = AddItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cart = resolve_cart(request)
        services.add_item(cart=cart, **serializer.validated_data)
        return cart_response(request, cart, status_code=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=UpdateItemInputSerializer, responses={200: CartSerializer})
    def patch(self, request: Request, item_id: int) -> Response:
        serializer = UpdateItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cart = resolve_cart(request)
        services.set_item_quantity(cart=cart, item_id=item_id, **serializer.validated_data)
        return cart_response(request, cart)

    @extend_schema(responses={200: CartSerializer})
    def delete(self, request: Request, item_id: int) -> Response:
        cart = resolve_cart(request)
        services.remove_item(cart=cart, item_id=item_id)
        return cart_response(request, cart)
