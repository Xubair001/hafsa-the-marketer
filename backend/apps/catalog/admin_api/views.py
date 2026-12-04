"""Thin HTTP layer for managing the catalog. Staff only."""

from django.http import Http404, HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit import services as audit
from apps.core.pagination import StandardPagination
from apps.core.permissions import IsStaffUser
from apps.inventory import selectors as inventory_selectors

from .. import admin_selectors, importing, services
from ..exceptions import InvalidCatalogDataError
from . import serializers

ALL_PARSERS = [JSONParser, MultiPartParser, FormParser]


def _stock_for(products) -> dict:
    variant_ids = [variant.pk for product in products for variant in product.variants.all()]
    return inventory_selectors.get_stock_snapshots(variant_ids=variant_ids)


def _product_response(request: Request, product_id: int, *, status_code: int = status.HTTP_200_OK):
    product = admin_selectors.get_product_for_admin(product_id=product_id)
    context = {"request": request, "stock": _stock_for([product])}
    data = serializers.AdminProductDetailSerializer(product, context=context).data
    return Response(data, status=status_code)


class StaffAPIView(APIView):
    permission_classes = [IsStaffUser]
    min_write_role = "manager"  # staff may look; changing the catalogue is for managers


# --- Categories --------------------------------------------------------------------------------


class CategoryListCreateView(StaffAPIView):
    parser_classes = ALL_PARSERS

    @extend_schema(responses={200: serializers.AdminCategorySerializer(many=True)})
    def get(self, request: Request) -> Response:
        categories = admin_selectors.list_categories_for_admin()
        data = serializers.AdminCategorySerializer(
            categories, many=True, context={"request": request}
        ).data
        return Response(data)

    @extend_schema(
        request=serializers.CategoryInputSerializer,
        responses={201: serializers.AdminCategorySerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = serializers.CategoryInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        category = services.create_category(**serializer.validated_data)
        fresh = admin_selectors.get_category_for_admin(category_id=category.pk)
        data = serializers.AdminCategorySerializer(fresh, context={"request": request}).data
        return Response(data, status=status.HTTP_201_CREATED)


class CategoryDetailView(StaffAPIView):
    parser_classes = ALL_PARSERS

    @extend_schema(
        request=serializers.CategoryInputSerializer,
        responses={200: serializers.AdminCategorySerializer},
    )
    def patch(self, request: Request, category_id: int) -> Response:
        category = admin_selectors.get_category_for_admin(category_id=category_id)
        if category is None:
            raise Http404
        serializer = serializers.CategoryInputSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_category(category=category, **serializer.validated_data)
        fresh = admin_selectors.get_category_for_admin(category_id=category_id)
        data = serializers.AdminCategorySerializer(fresh, context={"request": request}).data
        return Response(data)

    @extend_schema(responses={204: None})
    def delete(self, request: Request, category_id: int) -> Response:
        category = admin_selectors.get_category_for_admin(category_id=category_id)
        if category is None:
            raise Http404
        services.delete_category(category=category)
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Products ----------------------------------------------------------------------------------


class ProductBulkView(StaffAPIView):
    """Do one thing to many products at once: publish, hide, delete, move, run a sale, reprice."""

    @extend_schema(
        request=serializers.BulkActionInputSerializer,
        responses={200: serializers.BulkActionResultSerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = serializers.BulkActionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        products = list(admin_selectors.list_products_for_admin().filter(pk__in=data["ids"]))
        result = services.apply_bulk_action(
            products=products,
            action=data["action"],
            category=data.get("category"),
            percent=data["percent"],
        )
        count = len(products)
        audit.annotate(
            request, f"Bulk action '{data['action']}' on {count} product{'s' if count != 1 else ''}"
        )
        return Response(result)


class ProductDuplicateView(StaffAPIView):
    @extend_schema(request=None, responses={201: serializers.AdminProductDetailSerializer})
    def post(self, request: Request, product_id: int) -> Response:
        product = admin_selectors.get_product_for_admin(product_id=product_id)
        if product is None:
            raise Http404
        copy = services.duplicate_product(product=product)
        return _product_response(request, copy.pk, status_code=status.HTTP_201_CREATED)


class ProductListCreateView(StaffAPIView):
    @extend_schema(responses={200: serializers.AdminProductListSerializer(many=True)})
    def get(self, request: Request) -> Response:
        queryset = admin_selectors.list_products_for_admin(
            search=request.query_params.get("q", "").strip(),
            status=request.query_params.get("status", ""),
        )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        context = {"request": request, "stock": _stock_for(page)}
        data = serializers.AdminProductListSerializer(page, many=True, context=context).data
        return paginator.get_paginated_response(data)

    @extend_schema(
        request=serializers.ProductInputSerializer,
        responses={201: serializers.AdminProductDetailSerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = serializers.ProductInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = services.create_product(**serializer.validated_data)
        return _product_response(request, product.pk, status_code=status.HTTP_201_CREATED)


class ProductDetailView(StaffAPIView):
    @extend_schema(responses={200: serializers.AdminProductDetailSerializer})
    def get(self, request: Request, product_id: int) -> Response:
        if admin_selectors.get_product_for_admin(product_id=product_id) is None:
            raise Http404
        return _product_response(request, product_id)

    @extend_schema(
        request=serializers.ProductUpdateSerializer,
        responses={200: serializers.AdminProductDetailSerializer},
    )
    def patch(self, request: Request, product_id: int) -> Response:
        product = admin_selectors.get_product_for_admin(product_id=product_id)
        if product is None:
            raise Http404
        serializer = serializers.ProductUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_product(product=product, **serializer.validated_data)
        return _product_response(request, product_id)

    @extend_schema(responses={204: None})
    def delete(self, request: Request, product_id: int) -> Response:
        product = admin_selectors.get_product_for_admin(product_id=product_id)
        if product is None:
            raise Http404
        services.delete_product(product=product)
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Variants ----------------------------------------------------------------------------------


class VariantCreateView(StaffAPIView):
    @extend_schema(
        request=serializers.VariantInputSerializer,
        responses={201: serializers.AdminProductDetailSerializer},
    )
    def post(self, request: Request, product_id: int) -> Response:
        product = admin_selectors.get_product_for_admin(product_id=product_id)
        if product is None:
            raise Http404
        serializer = serializers.VariantInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.create_variant(product=product, **serializer.validated_data)
        return _product_response(request, product_id, status_code=status.HTTP_201_CREATED)


class VariantDetailView(StaffAPIView):
    @extend_schema(
        request=serializers.VariantUpdateSerializer,
        responses={200: serializers.AdminProductDetailSerializer},
    )
    def patch(self, request: Request, variant_id: int) -> Response:
        variant = admin_selectors.get_variant_for_admin(variant_id=variant_id)
        if variant is None:
            raise Http404
        serializer = serializers.VariantUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_variant(variant=variant, **serializer.validated_data)
        return _product_response(request, variant.product_id)


# --- Images ------------------------------------------------------------------------------------


class ImageUploadView(StaffAPIView):
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        request=serializers.ImageUploadSerializer,
        responses={201: serializers.AdminProductDetailSerializer},
    )
    def post(self, request: Request, product_id: int) -> Response:
        product = admin_selectors.get_product_for_admin(product_id=product_id)
        if product is None:
            raise Http404
        serializer = serializers.ImageUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.add_product_image(
            product=product,
            uploaded_file=serializer.validated_data["image"],
            alt_text=serializer.validated_data.get("alt_text", ""),
        )
        return _product_response(request, product_id, status_code=status.HTTP_201_CREATED)


class ImageOrderView(StaffAPIView):
    @extend_schema(
        request=serializers.ImageOrderSerializer,
        responses={200: serializers.AdminProductDetailSerializer},
    )
    def post(self, request: Request, product_id: int) -> Response:
        product = admin_selectors.get_product_for_admin(product_id=product_id)
        if product is None:
            raise Http404
        serializer = serializers.ImageOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.reorder_product_images(
            product=product, ordered_image_ids=serializer.validated_data["image_ids"]
        )
        return _product_response(request, product_id)


class ImageDetailView(StaffAPIView):
    @extend_schema(
        request=serializers.ImageUpdateSerializer,
        responses={200: serializers.AdminProductDetailSerializer},
    )
    def patch(self, request: Request, image_id: int) -> Response:
        image = admin_selectors.get_image_for_admin(image_id=image_id)
        if image is None:
            raise Http404
        serializer = serializers.ImageUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.update_image_alt_text(image=image, alt_text=serializer.validated_data["alt_text"])
        return _product_response(request, image.product_id)

    @extend_schema(responses={200: serializers.AdminProductDetailSerializer})
    def delete(self, request: Request, image_id: int) -> Response:
        image = admin_selectors.get_image_for_admin(image_id=image_id)
        if image is None:
            raise Http404
        product_id = image.product_id
        services.remove_product_image(image=image)
        return _product_response(request, product_id)


class ProductImportTemplateView(StaffAPIView):
    """A ready-to-fill spreadsheet with the right columns and two example rows."""

    @extend_schema(responses={200: OpenApiTypes.STR})
    def get(self, request: Request) -> HttpResponse:
        response = HttpResponse(importing.template_csv(), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="hafsa-products-template.csv"'
        return response


class ProductImportView(StaffAPIView):
    """Load products, sizes, prices and stock from a CSV file. Check first with dry_run."""

    parser_classes = [MultiPartParser]

    @extend_schema(
        request={"multipart/form-data": serializers.ProductImportInputSerializer},
        responses={200: serializers.ProductImportResultSerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = serializers.ProductImportInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        result = importing.run_import(
            content=data["file"].read(), actor=request.user, dry_run=data["dry_run"]
        )
        if result["saved"]:
            audit.annotate(
                request,
                f"Imported {result['products']} products from a file ({result['sizes']} sizes)",
            )
        return Response(result)


class ProductPhotoMatchView(StaffAPIView):
    """Attach many photos at once. A photo named NP-885.jpg goes to product NP-885."""

    parser_classes = [MultiPartParser]

    @extend_schema(
        request={"multipart/form-data": OpenApiTypes.OBJECT},
        responses={200: serializers.PhotoMatchResultSerializer},
    )
    def post(self, request: Request) -> Response:
        files = request.FILES.getlist("images")
        if not files:
            raise InvalidCatalogDataError("Choose at least one photo.")
        if len(files) > 100:
            raise InvalidCatalogDataError("Send at most 100 photos at a time.")
        result = importing.attach_photos(files=files)
        audit.annotate(request, f"Attached {result['attached']} photos by product code")
        return Response(result)
