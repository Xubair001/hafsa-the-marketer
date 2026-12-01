from apps.inventory import services
from apps.inventory.models import Location


def make_location(*, name: str = "Online Warehouse", is_default: bool = True) -> Location:
    return Location.objects.create(name=name, is_default=is_default)


def stock_up(*, variant, location: Location, quantity: int):
    return services.receive_stock(variant_id=variant.pk, location=location, quantity=quantity)
