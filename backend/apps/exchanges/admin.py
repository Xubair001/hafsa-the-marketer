from django.contrib import admin

from .models import ExchangeRequest


@admin.register(ExchangeRequest)
class ExchangeRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "order", "order_item", "requested_variant", "status", "created_at")
    list_filter = ("status", "reason")
    search_fields = ("order__email", "order__recipient_name")
    raw_id_fields = ("order", "order_item", "requested_variant", "resolved_by")
