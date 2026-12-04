from django.urls import path

from . import views

app_name = "catalog"

urlpatterns = [
    path("categories/", views.CategoryTreeView.as_view(), name="category-tree"),
    path("products/", views.ProductListView.as_view(), name="product-list"),
    # Must come before the slug route, or "facets" would be read as a product address.
    path("products/facets/", views.ProductFacetsView.as_view(), name="product-facets"),
    path("products/suggest/", views.ProductSuggestView.as_view(), name="product-suggest"),
    path("products/<slug:slug>/", views.ProductDetailView.as_view(), name="product-detail"),
]
