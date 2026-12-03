from django.urls import path

from . import views

app_name = "orders"

urlpatterns = [
    path("", views.OrderListCreateView.as_view(), name="list-create"),
    path("track/", views.OrderTrackingLookupView.as_view(), name="track"),
    path("<uuid:public_id>/", views.OrderDetailView.as_view(), name="detail"),
    path("<uuid:public_id>/invoice/", views.OrderInvoiceView.as_view(), name="invoice"),
]
