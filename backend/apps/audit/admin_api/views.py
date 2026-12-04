"""Owners can read the record of who changed what."""

from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from ..models import AuditEntry


class AuditEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditEntry
        fields = ("id", "created_at", "actor_email", "summary", "method", "path", "object_id")
        read_only_fields = fields


class AuditListView(APIView):
    permission_classes = [IsStaffUser]
    min_role = "owner"

    @extend_schema(responses={200: AuditEntrySerializer(many=True)})
    def get(self, request: Request) -> Response:
        entries = AuditEntry.objects.all()
        who = request.query_params.get("actor", "").strip()
        if who:
            entries = entries.filter(actor_email__icontains=who)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(entries, request, view=self)
        return paginator.get_paginated_response(AuditEntrySerializer(page, many=True).data)
