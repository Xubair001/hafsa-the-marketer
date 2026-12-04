from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors, services
from ..serializers import (
    AdminMessageSerializer,
    BannerInputSerializer,
    BannerSerializer,
    EditablePageSerializer,
    PageContentInputSerializer,
    PageContentSerializer,
    RedirectInputSerializer,
    RedirectSerializer,
    ResolveInputSerializer,
    editable_page_rows,
)
from ..site_pages import EDITABLE_PAGES


class MessageListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: AdminMessageSerializer(many=True)})
    def get(self, request: Request) -> Response:
        queryset = selectors.list_messages(
            state=request.query_params.get("state", ""),
            search=request.query_params.get("q", "").strip(),
        )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(AdminMessageSerializer(page, many=True).data)


class MessageResolveView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(request=ResolveInputSerializer, responses={200: AdminMessageSerializer})
    def post(self, request: Request, message_id: int) -> Response:
        message = selectors.get_message(message_id=message_id)
        if message is None:
            raise Http404
        serializer = ResolveInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.set_resolved(
            message=message, resolved=serializer.validated_data["resolved"], actor=request.user
        )
        return Response(AdminMessageSerializer(message).data)


class BannerListCreateView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"

    @extend_schema(responses={200: BannerSerializer(many=True)})
    def get(self, request: Request) -> Response:
        banners = selectors.list_banners()
        return Response(BannerSerializer(banners, many=True, context={"request": request}).data)

    @extend_schema(request=BannerInputSerializer, responses={201: BannerSerializer})
    def post(self, request: Request) -> Response:
        serializer = BannerInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        data.pop("remove_image", None)
        banner = services.create_banner(image=data.pop("image", None), **data)
        return Response(
            BannerSerializer(banner, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class BannerDetailView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"

    @extend_schema(request=BannerInputSerializer, responses={200: BannerSerializer})
    def patch(self, request: Request, banner_id: int) -> Response:
        banner = selectors.get_banner(banner_id=banner_id)
        if banner is None:
            raise Http404
        serializer = BannerInputSerializer(banner, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        banner = services.update_banner(
            banner=banner,
            image=data.pop("image", None),
            remove_image=data.pop("remove_image", False),
            **data,
        )
        return Response(BannerSerializer(banner, context={"request": request}).data)

    @extend_schema(responses={204: None})
    def delete(self, request: Request, banner_id: int) -> Response:
        banner = selectors.get_banner(banner_id=banner_id)
        if banner is None:
            raise Http404
        services.delete_banner(banner=banner)
        return Response(status=status.HTTP_204_NO_CONTENT)


class EditablePageListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: EditablePageSerializer(many=True)})
    def get(self, request: Request) -> Response:
        customised = set(selectors.list_pages().values_list("slug", flat=True))
        return Response(editable_page_rows(customised))


class EditablePageDetailView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"

    @extend_schema(responses={200: PageContentSerializer})
    def get(self, request: Request, slug: str) -> Response:
        if slug not in EDITABLE_PAGES:
            raise Http404
        page = selectors.get_page(slug=slug)
        if page is None:
            raise Http404
        return Response(PageContentSerializer(page).data)

    @extend_schema(request=PageContentInputSerializer, responses={200: PageContentSerializer})
    def put(self, request: Request, slug: str) -> Response:
        if slug not in EDITABLE_PAGES:
            raise Http404
        serializer = PageContentInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        page = services.save_page(
            slug=slug,
            title=data["title"],
            description=data.get("description", ""),
            body=data["body"],
        )
        return Response(PageContentSerializer(page).data)

    @extend_schema(responses={204: None})
    def delete(self, request: Request, slug: str) -> Response:
        if slug not in EDITABLE_PAGES:
            raise Http404
        services.revert_page(slug=slug)
        return Response(status=status.HTTP_204_NO_CONTENT)


class RedirectListCreateView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"

    @extend_schema(responses={200: RedirectSerializer(many=True)})
    def get(self, request: Request) -> Response:
        paginator = StandardPagination()
        page = paginator.paginate_queryset(selectors.list_redirects(), request, view=self)
        return paginator.get_paginated_response(RedirectSerializer(page, many=True).data)

    @extend_schema(request=RedirectInputSerializer, responses={201: RedirectSerializer})
    def post(self, request: Request) -> Response:
        serializer = RedirectInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        redirect = services.save_redirect(**serializer.validated_data)
        return Response(RedirectSerializer(redirect).data, status=status.HTTP_201_CREATED)


class RedirectDetailView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"

    @extend_schema(responses={204: None})
    def delete(self, request: Request, redirect_id: int) -> Response:
        redirect = selectors.get_redirect(redirect_id=redirect_id)
        if redirect is None:
            raise Http404
        services.delete_redirect(redirect=redirect)
        return Response(status=status.HTTP_204_NO_CONTENT)
