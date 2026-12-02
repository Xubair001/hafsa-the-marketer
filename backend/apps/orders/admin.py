from django.contrib import admin

from .models import Order, OrderItem, OrderStatusChange


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    readonly_fields = (
        "product_name",
        "product_code",
        "sku",
        "size",
        "unit_price_minor",
        "quantity",
        "line_total_minor",
        "variant",
    )

    def has_add_permission(self, request, obj=None) -> bool:
        return False


class OrderStatusChangeInline(admin.TabularInline):
    model = OrderStatusChange
    extra = 0
    can_delete = False
    readonly_fields = ("from_status", "to_status", "note", "changed_by", "created_at")

    def has_add_permission(self, request, obj=None) -> bool:
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "number",
        "recipient_name",
        "city",
        "status",
        "payment_method",
        "total_minor",
        "created_at",
    )
    list_filter = ("status", "payment_method", "payment_status")
    search_fields = ("recipient_name", "email", "phone_number")
    inlines = [OrderItemInline, OrderStatusChangeInline]
    readonly_fields = (
        "public_id",
        "subtotal_minor",
        "shipping_minor",
        "discount_minor",
        "total_minor",
        "currency",
        "created_at",
    )
