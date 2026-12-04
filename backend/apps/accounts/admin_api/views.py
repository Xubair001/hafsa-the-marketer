"""Thin HTTP layer for managing the team. Owners only."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsStaffUser

from .. import selectors, services
from . import serializers


class TeamView(APIView):
    permission_classes = [IsStaffUser]
    min_role = "owner"

    @extend_schema(responses={200: serializers.TeamMemberSerializer(many=True)})
    def get(self, request: Request) -> Response:
        return Response(serializers.TeamMemberSerializer(selectors.list_team(), many=True).data)

    @extend_schema(
        request=serializers.TeamMemberCreateSerializer,
        responses={201: serializers.TeamMemberSerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = serializers.TeamMemberCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = services.add_team_member(
            email=data["email"],
            password=data["password"],
            role=data["role"],
            full_name=data.get("full_name", ""),
        )
        return Response(
            serializers.TeamMemberSerializer(member).data, status=status.HTTP_201_CREATED
        )


class TeamMemberView(APIView):
    permission_classes = [IsStaffUser]
    min_role = "owner"

    @extend_schema(
        request=serializers.TeamMemberUpdateSerializer,
        responses={200: serializers.TeamMemberSerializer},
    )
    def patch(self, request: Request, user_id: int) -> Response:
        member = selectors.get_team_member(user_id=user_id)
        if member is None:
            raise Http404
        serializer = serializers.TeamMemberUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        member = services.update_team_member(
            member=member,
            acting=request.user,
            role=serializer.validated_data.get("role"),
            is_active=serializer.validated_data.get("is_active"),
        )
        return Response(serializers.TeamMemberSerializer(member).data)
