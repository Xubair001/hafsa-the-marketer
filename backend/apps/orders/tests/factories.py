from apps.cart import services as cart_services
from apps.catalog.tests.factories import make_category, make_product, make_variant
from apps.inventory.tests.factories import make_location, stock_up
from apps.orders import services
from apps.orders.enums import PaymentMethod

CUSTOMER = services.CustomerDetails(email="Buyer@Example.com", phone_number="+923001234567")
ADDRESS = services.DeliveryAddress(
    recipient_name="Hafsa Buyer", line_1="12 Garden Road", city="Faisalabad"
)


def make_stocked_variant(
    *, code: str, price_minor: int = 1_000_000, stock: int = 5, size: str = "M"
):
    category = make_category(name=f"Cat {code}", slug=f"cat-{code.lower()}")
    variant = make_variant(
        product=make_product(category=category, code=code, name=f"Frock {code}"),
        size=size,
        price_minor=price_minor,
    )
    stock_up(variant=variant, location=make_location_once(), quantity=stock)
    return variant


def make_location_once():
    from apps.inventory.models import Location

    return Location.objects.first() or make_location()


def fill_cart(*, session_key: str = "guest-1", user=None, lines: list[tuple]):
    cart = cart_services.get_or_create_cart(user=user, session_key=None if user else session_key)
    for variant, quantity in lines:
        cart_services.add_item(cart=cart, variant_id=variant.pk, quantity=quantity)
    return cart


def place(cart, *, user=None, payment_method=PaymentMethod.CASH_ON_DELIVERY, address=ADDRESS):
    return services.place_order(
        cart=cart,
        user=user,
        customer=CUSTOMER,
        address=address,
        payment_method=payment_method,
    )
