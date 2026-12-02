from django.urls import path

from . import views

urlpatterns = [
    path(
        "variants/<int:variant_id>/stock/", views.VariantStockView.as_view(), name="variant-stock"
    ),
]
