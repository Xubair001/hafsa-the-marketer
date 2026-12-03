from django.contrib import admin

from .models import StockAlert


@admin.register(StockAlert)
class StockAlertAdmin(admin.ModelAdmin):
    list_display = ("email", "variant", "created_at", "notified_at")
    list_filter = ("notified_at",)
    search_fields = ("email",)
    raw_id_fields = ("variant",)
