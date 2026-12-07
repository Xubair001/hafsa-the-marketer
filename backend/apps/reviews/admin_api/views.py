from django.http import Http404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser

from .. import selectors, services
from .serializers import AdminReviewSerializer, ReviewVisibilitySerializer


class ReviewListView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(
        parameters=[OpenApiParameter("status", str, description="published or hidden")],
        responses={200: AdminReviewSerializer(many=True)},
    )
    def get(self, request: Request) -> Response:
        visibility = {"published": True, "hidden": False}.get(request.query_params.get("status"))
        paginator = StandardPagination()
        page = paginator.paginate_queryset(
            selectors.list_reviews_for_staff(is_published=visibility), request
        )
        return paginator.get_paginated_response(AdminReviewSerializer(page, many=True).data)


class ReviewDetailView(APIView):
    permission_classes = [IsStaffUser]

    @extend_schema(request=ReviewVisibilitySerializer, responses={200: AdminReviewSerializer})
    def patch(self, request: Request, review_id: int) -> Response:
        review = selectors.get_review(review_id=review_id)
        if review is None:
            raise Http404
        serializer = ReviewVisibilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.set_visibility(review=review, **serializer.validated_data)
        return Response(AdminReviewSerializer(review).data)
