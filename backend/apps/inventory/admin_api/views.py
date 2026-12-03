from django.http import Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog import admin_selectors as catalog_admin_selectors
from apps.core.exceptions import DomainError
from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors, services
from .serializers import StockAdjustmentSerializer, StockOverviewSerializer


class NoStockLocationError(DomainError):
    default_code = "no_stock_location"


class VariantStockView(APIView):
    """Add or remove units of one size. Every change is logged with who made it."""

    permission_classes = [IsStaffUser]

    @extend_schema(request=StockAdjustmentSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request: Request, variant_id: int) -> Response:
        variant = catalog_admin_selectors.get_variant_for_admin(variant_id=variant_id)
        if variant is None:
            raise Http404
        serializer = StockAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        location = selectors.get_default_location()
        if location is None:
            raise NoStockLocationError("No stock location is set up yet.")

        change = services.receive_stock if data["action"] == "add" else services.remove_stock
        change(
            variant_id=variant.pk,
            location=location,
            quantity=data["quantity"],
            reason=data["reason"],
            reference=data["note"],
            actor=request.user,
        )
        snapshot = selectors.get_stock_snapshots(variant_ids=[variant.pk]).get(
            variant.pk, {"on_hand": 0, "reserved": 0}
        )
        return Response({**snapshot, "available": snapshot["on_hand"] - snapshot["reserved"]})


class StockOverviewView(APIView):
    """All sizes with their stock, scarcest first. Filter with ?state=low|out and ?q=."""

    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: StockOverviewSerializer(many=True)})
    def get(self, request: Request) -> Response:
        queryset = selectors.list_stock_overview(
            search=request.query_params.get("q", "").strip(),
            state=request.query_params.get("state", ""),
        )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(StockOverviewSerializer(page, many=True).data)
