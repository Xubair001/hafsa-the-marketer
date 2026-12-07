from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core.health import HealthView

# Everything under /api/v1/admin/ is for staff only (each view enforces IsStaffUser).
admin_api_patterns = [
    path("", include("apps.dashboard.urls")),
    path("", include("apps.catalog.admin_api.urls")),
    path("", include("apps.inventory.admin_api.urls")),
    path("", include("apps.orders.admin_api.urls")),
    path("", include("apps.content.admin_api.urls")),
    path("", include("apps.shipping.admin_api.urls")),
    path("", include("apps.coupons.admin_api.urls")),
    path("", include("apps.exchanges.admin_api.urls")),
    path("", include("apps.notifications.admin_api.urls")),
    path("", include("apps.accounts.admin_api.urls")),
    path("", include("apps.audit.admin_api.urls")),
    path("", include("apps.reviews.admin_api.urls")),
]

api_v1_patterns = [
    path("admin/", include((admin_api_patterns, "admin"))),
    path("health/", HealthView.as_view(), name="health"),
    path("auth/", include("apps.accounts.urls")),
    path("cart/", include("apps.cart.urls")),
    path("orders/", include("apps.orders.urls")),
    path("", include("apps.content.urls")),
    path("wishlist/", include("apps.wishlist.urls")),
    path("", include("apps.exchanges.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.reviews.urls")),
    path("", include("apps.catalog.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include((api_v1_patterns, "api_v1"))),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
