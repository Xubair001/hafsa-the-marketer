from django.urls import path

from . import views

urlpatterns = [
    path("messages/", views.MessageListView.as_view(), name="message-list"),
    path(
        "messages/<int:message_id>/resolve/",
        views.MessageResolveView.as_view(),
        name="message-resolve",
    ),
    path("banners/", views.BannerListCreateView.as_view(), name="banner-list"),
    path("banners/<int:banner_id>/", views.BannerDetailView.as_view(), name="banner-detail"),
    path("site-pages/", views.EditablePageListView.as_view(), name="site-page-list"),
    path(
        "site-pages/<slug:slug>/", views.EditablePageDetailView.as_view(), name="site-page-detail"
    ),
    path("redirects/", views.RedirectListCreateView.as_view(), name="redirect-list"),
    path(
        "redirects/<int:redirect_id>/", views.RedirectDetailView.as_view(), name="redirect-detail"
    ),
]
