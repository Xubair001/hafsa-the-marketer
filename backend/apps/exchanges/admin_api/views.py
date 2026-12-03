"""Thin HTTP layer for managing exchange requests. Staff only."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors, services
from .serializers import AdminExchangeSerializer, ResolveExchangeInputSerializer


class ExchangeListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: AdminExchangeSerializer(many=True)})
    def get(self, request: Request) -> Response:
        queryset = selectors.list_for_admin(status=request.query_params.get("status", ""))
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(AdminExchangeSerializer(page, many=True).data)


class ExchangeResolveView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(request=ResolveExchangeInputSerializer, responses={200: AdminExchangeSerializer})
    def post(self, request: Request, exchange_id: int) -> Response:
        exchange = selectors.get_for_admin(exchange_id=exchange_id)
        if exchange is None:
            raise Http404
        serializer = ResolveExchangeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.resolve_exchange(
            exchange=exchange,
            new_status=serializer.validated_data["status"],
            staff_note=serializer.validated_data["staff_note"],
            actor=request.user,
        )
        return Response(
            AdminExchangeSerializer(selectors.get_for_admin(exchange_id=exchange_id)).data
        )
