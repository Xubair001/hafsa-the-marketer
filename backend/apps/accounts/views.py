"""Thin HTTP layer for accounts: parse input, call a service or selector, shape the response."""

from django.contrib.auth import login, logout
from django.middleware.csrf import get_token
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cart import services as cart_services
from apps.wishlist import services as wishlist_services

from . import selectors, services
from .serializers import (
    AddressInputSerializer,
    AddressOutputSerializer,
    LoginInputSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProfileUpdateInputSerializer,
    RegisterInputSerializer,
    UserOutputSerializer,
)


def sign_in(request: Request, user) -> None:
    """Start a session for the user and carry over the bag and wishlist they built as a guest."""
    guest_session_key = request.session.session_key
    login(request, user)
    if guest_session_key:
        cart_services.merge_guest_cart_into_user_cart(session_key=guest_session_key, user=user)
        wishlist_services.merge_guest_into_user(session_key=guest_session_key, user=user)


class CsrfTokenView(APIView):
    """Gives the browser a CSRF cookie before it posts a form."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: None})
    def get(self, request: Request) -> Response:
        return Response({"csrf_token": get_token(request)})


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    @extend_schema(request=RegisterInputSerializer, responses={201: UserOutputSerializer})
    def post(self, request: Request) -> Response:
        serializer = RegisterInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        details = {k: v for k, v in serializer.validated_data.items() if k != "website"}
        user = services.register_user(**details)
        sign_in(request, user)
        return Response(UserOutputSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    @extend_schema(request=LoginInputSerializer, responses={200: UserOutputSerializer})
    def post(self, request: Request) -> Response:
        serializer = LoginInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = services.verify_credentials(**serializer.validated_data)
        sign_in(request, user)
        return Response(UserOutputSerializer(user).data)


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    @extend_schema(request=PasswordResetRequestSerializer, responses={204: None})
    def post(self, request: Request) -> Response:
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.request_password_reset(**serializer.validated_data)
        # Same answer whether or not the address has an account, so it cannot be probed.
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "auth"

    @extend_schema(request=PasswordResetConfirmSerializer, responses={204: None})
    def post(self, request: Request) -> Response:
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.reset_password(**serializer.validated_data)
        return Response(status=status.HTTP_204_NO_CONTENT)


class LogoutView(APIView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request: Request) -> Response:
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserOutputSerializer})
    def get(self, request: Request) -> Response:
        return Response(UserOutputSerializer(request.user).data)

    @extend_schema(request=ProfileUpdateInputSerializer, responses={200: UserOutputSerializer})
    def patch(self, request: Request) -> Response:
        serializer = ProfileUpdateInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = services.update_profile(user=request.user, **serializer.validated_data)
        return Response(UserOutputSerializer(user).data)


class AddressListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: AddressOutputSerializer(many=True)})
    def get(self, request: Request) -> Response:
        addresses = selectors.list_addresses_for_user(user=request.user)
        return Response(AddressOutputSerializer(addresses, many=True).data)

    @extend_schema(request=AddressInputSerializer, responses={201: AddressOutputSerializer})
    def post(self, request: Request) -> Response:
        serializer = AddressInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        address = services.add_address(user=request.user, **serializer.validated_data)
        return Response(AddressOutputSerializer(address).data, status=status.HTTP_201_CREATED)


class AddressDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=AddressInputSerializer, responses={200: AddressOutputSerializer})
    def put(self, request: Request, address_id: int) -> Response:
        serializer = AddressInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        address = services.update_address(
            user=request.user, address_id=address_id, **serializer.validated_data
        )
        return Response(AddressOutputSerializer(address).data)

    @extend_schema(responses={204: None})
    def delete(self, request: Request, address_id: int) -> Response:
        services.delete_address(user=request.user, address_id=address_id)
        return Response(status=status.HTTP_204_NO_CONTENT)
