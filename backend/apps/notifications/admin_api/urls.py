from django.urls import path

from . import views

urlpatterns = [
    path("stock-alerts/", views.StockDemandListView.as_view(), name="stock-demand"),
]
