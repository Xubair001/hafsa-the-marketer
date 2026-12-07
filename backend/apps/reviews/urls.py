from django.urls import path

from . import views

app_name = "reviews"

urlpatterns = [
    path(
        "products/<slug:slug>/reviews/", views.ProductReviewsView.as_view(), name="product-reviews"
    ),
    path(
        "products/<slug:slug>/reviews/me/",
        views.MyReviewStateView.as_view(),
        name="my-review-state",
    ),
]
