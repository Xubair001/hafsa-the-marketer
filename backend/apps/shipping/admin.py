from django.contrib import admin

from .models import ShippingRule


@admin.register(ShippingRule)
class ShippingRuleAdmin(admin.ModelAdmin):
    list_display = ("name", "country_code", "fee_minor", "free_over_minor", "is_active")
