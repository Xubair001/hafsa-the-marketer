from django.urls import path

from . import views

urlpatterns = [
    path("coupons/", views.CouponListCreateView.as_view(), name="coupon-list"),
    path("coupons/<int:coupon_id>/", views.CouponDetailView.as_view(), name="coupon-detail"),
]
