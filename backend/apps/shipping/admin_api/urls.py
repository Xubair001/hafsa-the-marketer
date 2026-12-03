from django.urls import path

from . import views

urlpatterns = [
    path("shipping-rules/", views.ShippingRuleListCreateView.as_view(), name="shipping-rule-list"),
    path(
        "shipping-rules/<int:rule_id>/",
        views.ShippingRuleDetailView.as_view(),
        name="shipping-rule-detail",
    ),
]
