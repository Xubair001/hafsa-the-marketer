"""Thin HTTP layer for managing shipping prices. Staff only."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsStaffUser

from .. import selectors, services
from .serializers import ShippingRuleSerializer


class ShippingRuleListCreateView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"  # staff may look; changing the catalogue is for managers

    @extend_schema(responses={200: ShippingRuleSerializer(many=True)})
    def get(self, request: Request) -> Response:
        return Response(ShippingRuleSerializer(selectors.list_rules(), many=True).data)

    @extend_schema(request=ShippingRuleSerializer, responses={201: ShippingRuleSerializer})
    def post(self, request: Request) -> Response:
        serializer = ShippingRuleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rule = services.create_rule(**serializer.validated_data)
        return Response(ShippingRuleSerializer(rule).data, status=status.HTTP_201_CREATED)


class ShippingRuleDetailView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"  # staff may look; changing the catalogue is for managers

    @extend_schema(request=ShippingRuleSerializer, responses={200: ShippingRuleSerializer})
    def patch(self, request: Request, rule_id: int) -> Response:
        rule = selectors.get_rule(rule_id=rule_id)
        if rule is None:
            raise Http404
        serializer = ShippingRuleSerializer(rule, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        rule = services.update_rule(rule=rule, **serializer.validated_data)
        return Response(ShippingRuleSerializer(rule).data)

    @extend_schema(responses={204: None})
    def delete(self, request: Request, rule_id: int) -> Response:
        rule = selectors.get_rule(rule_id=rule_id)
        if rule is None:
            raise Http404
        services.delete_rule(rule=rule)
        return Response(status=status.HTTP_204_NO_CONTENT)
