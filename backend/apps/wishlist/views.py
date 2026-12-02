"""Thin HTTP layer for the wishlist."""

import uuid

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.serializers import ProductListSerializer

from . import selectors, services
from .owner import WishlistOwner
from .serializers import AddToWishlistSerializer


def find_owner(request: Request) -> WishlistOwner | None:
    """Whose wishlist this is, if they have one. Never creates a session (safe for GET)."""
    if request.user.is_authenticated:
        return WishlistOwner(user=request.user)
    if request.session.session_key:
        return WishlistOwner(session_key=request.session.session_key)
    return None


def resolve_owner(request: Request) -> WishlistOwner:
    """The visitor's wishlist owner, starting a guest session if needed. For writes only."""
    if request.user.is_authenticated:
        return WishlistOwner(user=request.user)
    if not request.session.session_key:
        request.session.create()
    return WishlistOwner(session_key=request.session.session_key)


def ids_response(owner: WishlistOwner | None, *, status_code: int = status.HTTP_200_OK) -> Response:
    ids = selectors.list_product_ids(owner=owner) if owner else []
    return Response({"ids": [str(public_id) for public_id in ids]}, status=status_code)


class WishlistView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request: Request) -> Response:
        owner = find_owner(request)
        products = selectors.list_wishlist_products(owner=owner) if owner else []
        data = ProductListSerializer(products, many=True, context={"request": request}).data
        return Response({"count": len(products), "results": data})


class WishlistIdsView(APIView):
    """Just the ids, so every heart button on a page can show whether it is saved."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request: Request) -> Response:
        return ids_response(find_owner(request))


class WishlistItemListView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=AddToWishlistSerializer, responses={201: dict})
    def post(self, request: Request) -> Response:
        serializer = AddToWishlistSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        owner = resolve_owner(request)
        services.add_product(owner=owner, product_public_id=serializer.validated_data["product"])
        return ids_response(owner, status_code=status.HTTP_201_CREATED)


class WishlistItemDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: dict})
    def delete(self, request: Request, public_id: uuid.UUID) -> Response:
        owner = find_owner(request)
        if owner:
            services.remove_product(owner=owner, product_public_id=public_id)
        return ids_response(owner)
