from django.urls import path

from . import views

app_name = "notifications"

urlpatterns = [
    path("stock-alerts/", views.StockAlertCreateView.as_view(), name="stock-alert-create"),
]
