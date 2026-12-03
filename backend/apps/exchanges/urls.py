from django.urls import path

from . import views

app_name = "exchanges"

urlpatterns = [
    path("exchanges/", views.ExchangeCreateView.as_view(), name="create"),
    path(
        "exchanges/options/<uuid:public_id>/", views.ExchangeOptionsView.as_view(), name="options"
    ),
]
