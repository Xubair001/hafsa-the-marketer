"""Plain, readable order emails. Kept separate from services so wording is easy to change."""

from django.conf import settings
from django.core.mail import send_mail

from .models import Order


def _format_amount(amount_minor: int, currency: str) -> str:
    return f"{currency} {amount_minor / 100:,.0f}"


def send_order_confirmation(*, order: Order) -> None:
    lines = [
        f"{item.quantity} x {item.product_name} ({item.size}): "
        f"{_format_amount(item.line_total_minor, order.currency)}"
        for item in order.items.all()
    ]
    body = "\n".join(
        [
            f"Hello {order.recipient_name},",
            "",
            f"Thank you for your order {order.number} at {settings.SITE_NAME}.",
            "",
            *lines,
            "",
            f"Total: {_format_amount(order.total_minor, order.currency)}",
            f"Payment: {order.get_payment_method_display()}",
            "",
            f"Delivering to: {order.line_1}, {order.city}",
            "",
            "We will contact you shortly to confirm your order.",
        ]
    )
    send_mail(
        subject=f"Your order {order.number} is received",
        message=body,
        from_email=None,
        recipient_list=[order.email],
    )
