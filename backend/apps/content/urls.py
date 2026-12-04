from django.urls import path

from . import views

app_name = "content"

urlpatterns = [
    path("contact/", views.ContactView.as_view(), name="contact"),
    path("banners/", views.BannerListView.as_view(), name="banners"),
    path("redirects/lookup/", views.RedirectLookupView.as_view(), name="redirect-lookup"),
    path("site-pages/<slug:slug>/", views.PageContentView.as_view(), name="site-page"),
]
