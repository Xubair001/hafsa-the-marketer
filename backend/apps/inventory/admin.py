from django.contrib import admin

from .models import Location, StockLevel, StockMovement, StockReservation


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ("name", "is_default", "is_active")


@admin.register(StockLevel)
class StockLevelAdmin(admin.ModelAdmin):
    list_display = ("variant", "location", "quantity_on_hand", "quantity_reserved")
    list_select_related = ("variant", "location")
    search_fields = ("variant__sku",)
    readonly_fields = ("quantity_on_hand", "quantity_reserved")  # change via services only


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("variant", "location", "quantity_change", "reason", "reference", "created_at")
    list_select_related = ("variant", "location")
    list_filter = ("reason", "location")

    def has_change_permission(self, request, obj=None) -> bool:
        return False  # append-only

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


@admin.register(StockReservation)
class StockReservationAdmin(admin.ModelAdmin):
    list_display = ("variant", "quantity", "reference", "status", "expires_at")
    list_filter = ("status",)
