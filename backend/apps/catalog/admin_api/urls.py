from django.urls import path

from . import views

urlpatterns = [
    path("categories/", views.CategoryListCreateView.as_view(), name="category-list"),
    path(
        "categories/<int:category_id>/", views.CategoryDetailView.as_view(), name="category-detail"
    ),
    path("products/import/", views.ProductImportView.as_view(), name="product-import"),
    path(
        "products/import/template/",
        views.ProductImportTemplateView.as_view(),
        name="product-import-template",
    ),
    path(
        "products/import/photos/",
        views.ProductPhotoMatchView.as_view(),
        name="product-import-photos",
    ),
    path("products/bulk/", views.ProductBulkView.as_view(), name="product-bulk"),
    path("products/", views.ProductListCreateView.as_view(), name="product-list"),
    path("products/<int:product_id>/", views.ProductDetailView.as_view(), name="product-detail"),
    path(
        "products/<int:product_id>/duplicate/",
        views.ProductDuplicateView.as_view(),
        name="product-duplicate",
    ),
    path(
        "products/<int:product_id>/variants/",
        views.VariantCreateView.as_view(),
        name="variant-create",
    ),
    path("products/<int:product_id>/images/", views.ImageUploadView.as_view(), name="image-upload"),
    path(
        "products/<int:product_id>/images/order/",
        views.ImageOrderView.as_view(),
        name="image-order",
    ),
    path("variants/<int:variant_id>/", views.VariantDetailView.as_view(), name="variant-detail"),
    path("images/<int:image_id>/", views.ImageDetailView.as_view(), name="image-detail"),
]
