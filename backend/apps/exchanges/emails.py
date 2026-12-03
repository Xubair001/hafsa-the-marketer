"""Plain, readable exchange emails."""

from django.conf import settings
from django.core.mail import send_mail

from .enums import ExchangeStatus
from .models import ExchangeRequest


def _item_line(exchange: ExchangeRequest) -> str:
    item = exchange.order_item
    return f"{item.product_name}: size {item.size} to size {exchange.requested_variant.size}"


def send_exchange_received(*, exchange: ExchangeRequest) -> None:
    order = exchange.order
    send_mail(
        subject=f"We received your exchange request for {order.number}",
        message="\n".join(
            [
                f"Hello {order.recipient_name},",
                "",
                f"We have your exchange request for order {order.number}:",
                _item_line(exchange),
                "",
                "Our team will review it and email you the decision.",
                "",
                settings.SITE_NAME,
            ]
        ),
        from_email=None,
        recipient_list=[order.email],
    )


def send_exchange_resolved(*, exchange: ExchangeRequest) -> None:
    order = exchange.order
    approved = exchange.status == ExchangeStatus.APPROVED
    outcome = (
        "approved. Please send the piece back in its original condition and we will "
        "dispatch the new size."
        if approved
        else "not approved this time."
    )
    lines = [
        f"Hello {order.recipient_name},",
        "",
        f"Your exchange request for order {order.number} ({_item_line(exchange)}) was {outcome}",
    ]
    if exchange.staff_note:
        lines += ["", f"Note from our team: {exchange.staff_note}"]
    lines += ["", settings.SITE_NAME]
    send_mail(
        subject=f"Your exchange request for {order.number} was "
        f"{'approved' if approved else 'declined'}",
        message="\n".join(lines),
        from_email=None,
        recipient_list=[order.email],
    )
