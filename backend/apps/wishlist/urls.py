from django.urls import path

from . import views

app_name = "wishlist"

urlpatterns = [
    path("", views.WishlistView.as_view(), name="detail"),
    path("ids/", views.WishlistIdsView.as_view(), name="ids"),
    path("items/", views.WishlistItemListView.as_view(), name="item-list"),
    path("items/<uuid:public_id>/", views.WishlistItemDetailView.as_view(), name="item-detail"),
]
