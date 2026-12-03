from django.urls import path

from . import views

urlpatterns = [
    path("exchanges/", views.ExchangeListView.as_view(), name="exchange-list"),
    path(
        "exchanges/<int:exchange_id>/resolve/",
        views.ExchangeResolveView.as_view(),
        name="exchange-resolve",
    ),
]
