from django.urls import path

from . import views

urlpatterns = [
    path("customers/", views.CustomerListView.as_view(), name="customer-list"),
    path("orders/", views.OrderListView.as_view(), name="order-list"),
    path("orders/<int:order_id>/", views.OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:order_id>/status/", views.OrderStatusView.as_view(), name="order-status"),
    path(
        "orders/<int:order_id>/tracking/", views.OrderTrackingView.as_view(), name="order-tracking"
    ),
    path(
        "orders/<int:order_id>/details/",
        views.OrderDeliveryDetailsView.as_view(),
        name="order-details",
    ),
    path("orders/<int:order_id>/notes/", views.OrderNoteView.as_view(), name="order-note"),
]
