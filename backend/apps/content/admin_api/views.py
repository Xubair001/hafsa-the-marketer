from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors, services
from ..serializers import AdminMessageSerializer, ResolveInputSerializer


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
