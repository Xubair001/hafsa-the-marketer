from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from . import selectors, services
from .serializers import (
    BannerSerializer,
    ContactInputSerializer,
    PageContentSerializer,
    RedirectLookupSerializer,
)


class ContactView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "contact"

    @extend_schema(request=ContactInputSerializer, responses={201: None})
    def post(self, request: Request) -> Response:
        serializer = ContactInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        # A filled-in hidden field means a bot. Say "thanks" and quietly keep nothing.
        if not data.get("website"):
            services.submit_message(
                name=data["name"],
                email=data["email"],
                phone_number=data.get("phone_number", ""),
                message=data["message"],
            )
        return Response({"received": True}, status=status.HTTP_201_CREATED)


class BannerListView(APIView):
    """The banners the website should show right now."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: BannerSerializer(many=True)})
    def get(self, request: Request) -> Response:
        banners = selectors.list_active_banners()
        return Response(BannerSerializer(banners, many=True, context={"request": request}).data)


class PageContentView(APIView):
    """The owner's wording for an information page, if they have written their own."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: PageContentSerializer})
    def get(self, request: Request, slug: str) -> Response:
        page = selectors.get_page(slug=slug)
        if page is None:
            raise Http404
        return Response(PageContentSerializer(page).data)


class RedirectLookupView(APIView):
    """Where an old address should send the visitor, if the owner has set one up."""

    permission_classes = [AllowAny]
    throttle_scope = "suggest"

    @extend_schema(responses={200: RedirectLookupSerializer})
    def get(self, request: Request) -> Response:
        path = request.query_params.get("path", "")[:300]
        redirect = selectors.find_redirect(path=path)
        if redirect is None:
            raise Http404
        return Response({"to_path": redirect.to_path, "is_permanent": redirect.is_permanent})
