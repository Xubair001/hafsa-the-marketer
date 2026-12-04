"""Thin HTTP layer for managing coupons. Staff only."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors, services
from .serializers import CouponSerializer


class CouponListCreateView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"  # staff may look; changing the catalogue is for managers

    @extend_schema(responses={200: CouponSerializer(many=True)})
    def get(self, request: Request) -> Response:
        paginator = StandardPagination()
        page = paginator.paginate_queryset(selectors.list_coupons(), request, view=self)
        return paginator.get_paginated_response(CouponSerializer(page, many=True).data)

    @extend_schema(request=CouponSerializer, responses={201: CouponSerializer})
    def post(self, request: Request) -> Response:
        serializer = CouponSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        coupon = services.create_coupon(**serializer.validated_data)
        return Response(CouponSerializer(coupon).data, status=status.HTTP_201_CREATED)


class CouponDetailView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"  # staff may look; changing the catalogue is for managers

    @extend_schema(responses={200: CouponSerializer})
    def get(self, request: Request, coupon_id: int) -> Response:
        coupon = selectors.get_coupon(coupon_id=coupon_id)
        if coupon is None:
            raise Http404
        return Response(CouponSerializer(coupon).data)

    @extend_schema(request=CouponSerializer, responses={200: CouponSerializer})
    def patch(self, request: Request, coupon_id: int) -> Response:
        coupon = selectors.get_coupon(coupon_id=coupon_id)
        if coupon is None:
            raise Http404
        serializer = CouponSerializer(coupon, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        coupon = services.update_coupon(coupon=coupon, **serializer.validated_data)
        return Response(CouponSerializer(coupon).data)
