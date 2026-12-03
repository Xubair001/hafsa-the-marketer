"""Delete products and categories that browser tests created (DEBUG only)."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.catalog.models import Category, Product
from apps.content.models import ContactMessage
from apps.coupons.models import Coupon, CouponRedemption
from apps.inventory.models import StockMovement
from apps.notifications.models import StockAlert

E2E_CODE_PREFIX = "E2E-"
E2E_CATEGORY_PREFIX = "E2E "
E2E_COUPON_PREFIX = "E2E-"


class Command(BaseCommand):
    help = "Delete leftover products created by browser tests (development only)."

    def handle(self, *args, **options) -> None:
        if not settings.DEBUG:
            raise CommandError("Refusing to delete products while DEBUG is off.")
        leftovers = Product.all_objects.filter(code__startswith=E2E_CODE_PREFIX)
        count = leftovers.count()
        # Stock movements are an append-only audit log and cannot be deleted through a product.
        # These are throwaway test products in a development database, so clear them explicitly.
        StockMovement.objects.filter(variant__product__in=leftovers).delete()
        leftovers.delete()
        Category.objects.filter(name__startswith=E2E_CATEGORY_PREFIX).delete()
        test_coupons = Coupon.objects.filter(code__startswith=E2E_COUPON_PREFIX)
        CouponRedemption.objects.filter(coupon__in=test_coupons).delete()
        test_coupons.delete()
        ContactMessage.objects.filter(message__startswith="E2E message").delete()
        StockAlert.objects.filter(email__startswith="e2e+").delete()
        self.stdout.write(self.style.SUCCESS(f"Removed {count} test products."))
