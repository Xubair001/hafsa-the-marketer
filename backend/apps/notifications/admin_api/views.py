"""Staff view of which sold-out sizes shoppers are waiting for."""

from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors
from .serializers import StockDemandSerializer


class StockDemandListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(responses={200: StockDemandSerializer(many=True)})
    def get(self, request: Request) -> Response:
        paginator = StandardPagination()
        page = paginator.paginate_queryset(selectors.list_demand(), request, view=self)
        return paginator.get_paginated_response(StockDemandSerializer(page, many=True).data)
