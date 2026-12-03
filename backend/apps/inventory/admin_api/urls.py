from django.urls import path

from . import views

urlpatterns = [
    path("inventory/", views.StockOverviewView.as_view(), name="stock-overview"),
    path(
        "variants/<int:variant_id>/stock/", views.VariantStockView.as_view(), name="variant-stock"
    ),
]
