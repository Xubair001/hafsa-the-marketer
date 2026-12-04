"""Thin public catalog endpoints. Queries live in selectors."""

from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.inventory import selectors as inventory_selectors

from . import selectors
from .filters import ProductFilter
from .serializers import CategoryNodeSerializer, ProductDetailSerializer, ProductListSerializer


class ProductListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProductListSerializer
    pagination_class = StandardPagination
    filterset_class = ProductFilter

    def get_queryset(self):
        return selectors.list_active_products()


class ProductDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: ProductDetailSerializer})
    def get(self, request: Request, slug: str) -> Response:
        product = selectors.get_active_product_by_slug(slug=slug)
        if product is None:
            raise Http404
        availability = inventory_selectors.get_available_quantities(
            variant_ids=[variant.pk for variant in product.active_variants]
        )
        context = {"request": request, "availability": availability}
        return Response(ProductDetailSerializer(product, context=context).data)


class ProductFacetsView(APIView):
    """The filter options available for a category (or the whole shop)."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request: Request) -> Response:
        category = request.query_params.get("category") or None
        search = request.query_params.get("q", "")[:80]
        return Response(selectors.get_filter_facets(category_slug=category, search=search))


class ProductSuggestView(APIView):
    """A few matching products and categories while the shopper is still typing."""

    permission_classes = [AllowAny]
    throttle_scope = "suggest"

    @extend_schema(responses={200: dict})
    def get(self, request: Request) -> Response:
        text = request.query_params.get("q", "").strip()[:60]
        if len(text) < 2:
            return Response({"products": [], "categories": []})
        products = selectors.search_products(selectors.list_active_products(), text)[:6]
        categories = selectors.suggest_categories(text)
        return Response(
            {
                "products": ProductListSerializer(
                    products, many=True, context={"request": request}
                ).data,
                "categories": [{"name": c.name, "slug": c.slug} for c in categories],
            }
        )


class CategoryTreeView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses={200: CategoryNodeSerializer(many=True)})
    def get(self, request: Request) -> Response:
        tree = selectors.get_category_tree()
        return Response(CategoryNodeSerializer(tree, many=True, context={"request": request}).data)
