from celery import shared_task

from . import emails
from .models import ExchangeRequest


def _load(exchange_id: int) -> ExchangeRequest | None:
    return (
        ExchangeRequest.objects.select_related("order", "order_item", "requested_variant")
        .filter(pk=exchange_id)
        .first()
    )


@shared_task
def send_exchange_received_email(exchange_id: int) -> None:
    exchange = _load(exchange_id)
    if exchange is not None:
        emails.send_exchange_received(exchange=exchange)


@shared_task
def send_exchange_resolved_email(exchange_id: int) -> None:
    exchange = _load(exchange_id)
    if exchange is not None:
        emails.send_exchange_resolved(exchange=exchange)
