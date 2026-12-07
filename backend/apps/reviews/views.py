"""Thin HTTP layer for product reviews."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog import selectors as catalog_selectors
from apps.core.pagination import StandardPagination
from apps.core.permissions import IsSignedIn

from . import selectors, services
from .serializers import ReviewInputSerializer, ReviewOutputSerializer


def _product_or_404(slug: str):
    product = catalog_selectors.get_active_product_by_slug(slug=slug)
    if product is None:
        raise Http404
    return product


class ProductReviewsView(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsSignedIn()]

    def get_throttles(self):
        if self.request.method == "POST":
            self.throttle_scope = "review"
        return super().get_throttles()

    @extend_schema(responses={200: dict})
    def get(self, request: Request, slug: str) -> Response:
        product = _product_or_404(slug)
        paginator = StandardPagination()
        paginator.page_size = 10
        page = paginator.paginate_queryset(
            selectors.list_published_reviews(product=product), request
        )
        data = paginator.get_paginated_response(ReviewOutputSerializer(page, many=True).data).data
        data["summary"] = selectors.rating_summary(product=product)
        return Response(data)

    @extend_schema(request=ReviewInputSerializer, responses={201: ReviewOutputSerializer})
    def post(self, request: Request, slug: str) -> Response:
        product = _product_or_404(slug)
        serializer = ReviewInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        details = {k: v for k, v in serializer.validated_data.items() if k != "website"}
        review = services.create_review(user=request.user, product=product, **details)
        return Response(ReviewOutputSerializer(review).data, status=status.HTTP_201_CREATED)


class MyReviewStateView(APIView):
    """Tells the product page whether to show the review form to this visitor."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request: Request, slug: str) -> Response:
        product = _product_or_404(slug)
        if not request.user.is_authenticated:
            state = "signed_out"
        elif selectors.get_review_by_customer(user=request.user, product=product):
            state = "reviewed"
        elif selectors.has_received_product(user=request.user, product=product):
            state = "can_review"
        else:
            state = "not_purchased"
        return Response({"state": state})
