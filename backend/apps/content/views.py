from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .serializers import ContactInputSerializer


class ContactView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "contact"

    @extend_schema(request=ContactInputSerializer, responses={201: None})
    def post(self, request: Request) -> Response:
        serializer = ContactInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        # A filled-in hidden field means a bot. Say "thanks" and quietly keep nothing.
        if not data.get("website"):
            services.submit_message(
                name=data["name"],
                email=data["email"],
                phone_number=data.get("phone_number", ""),
                message=data["message"],
            )
        return Response({"received": True}, status=status.HTTP_201_CREATED)
