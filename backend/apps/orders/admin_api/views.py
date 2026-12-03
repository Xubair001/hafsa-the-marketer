"""Thin HTTP layer for managing orders. Staff only."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import admin_selectors, services
from . import serializers


def _order_response(order_id: int, *, status_code: int = status.HTTP_200_OK) -> Response:
    order = admin_selectors.get_order_for_admin(order_id=order_id)
    return Response(serializers.AdminOrderDetailSerializer(order).data, status=status_code)


class OrderListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: serializers.AdminOrderListSerializer(many=True)})
    def get(self, request: Request) -> Response:
        queryset = admin_selectors.list_orders_for_admin(
            status=request.query_params.get("status", ""),
            search=request.query_params.get("q", "").strip(),
        )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(
            serializers.AdminOrderListSerializer(page, many=True).data
        )


class OrderDetailView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: serializers.AdminOrderDetailSerializer})
    def get(self, request: Request, order_id: int) -> Response:
        if admin_selectors.get_order_for_admin(order_id=order_id) is None:
            raise Http404
        return _order_response(order_id)


class OrderStatusView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(
        request=serializers.StatusChangeInputSerializer,
        responses={200: serializers.AdminOrderDetailSerializer},
    )
    def post(self, request: Request, order_id: int) -> Response:
        order = admin_selectors.get_order_for_admin(order_id=order_id)
        if order is None:
            raise Http404
        serializer = serializers.StatusChangeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.change_order_status(
            order=order,
            new_status=serializer.validated_data["status"],
            note=serializer.validated_data["note"],
            actor=request.user,
        )
        return _order_response(order_id)


class OrderNoteView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(
        request=serializers.OrderNoteInputSerializer,
        responses={201: serializers.AdminOrderDetailSerializer},
    )
    def post(self, request: Request, order_id: int) -> Response:
        order = admin_selectors.get_order_for_admin(order_id=order_id)
        if order is None:
            raise Http404
        serializer = serializers.OrderNoteInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.add_order_note(
            order=order, note=serializer.validated_data["note"], actor=request.user
        )
        return _order_response(order_id, status_code=status.HTTP_201_CREATED)


class OrderTrackingView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(
        request=serializers.TrackingInputSerializer,
        responses={200: serializers.AdminOrderDetailSerializer},
    )
    def post(self, request: Request, order_id: int) -> Response:
        order = admin_selectors.get_order_for_admin(order_id=order_id)
        if order is None:
            raise Http404
        serializer = serializers.TrackingInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.set_tracking(order=order, actor=request.user, **serializer.validated_data)
        return _order_response(order_id)


class CustomerListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: serializers.AdminCustomerSerializer(many=True)})
    def get(self, request: Request) -> Response:
        queryset = admin_selectors.list_customers(search=request.query_params.get("q", "").strip())
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(
            serializers.AdminCustomerSerializer(page, many=True).data
        )


class OrderDeliveryDetailsView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(
        request=serializers.DeliveryDetailsInputSerializer,
        responses={200: serializers.AdminOrderDetailSerializer},
    )
    def patch(self, request: Request, order_id: int) -> Response:
        order = admin_selectors.get_order_for_admin(order_id=order_id)
        if order is None:
            raise Http404
        serializer = serializers.DeliveryDetailsInputSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_delivery_details(
            order=order, actor=request.user, **serializer.validated_data
        )
        return _order_response(order_id)
