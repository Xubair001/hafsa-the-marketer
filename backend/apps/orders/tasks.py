from celery import shared_task

from . import emails
from .models import Order


@shared_task
def send_order_confirmation_email(order_id: int) -> None:
    order = Order.objects.prefetch_related("items").filter(pk=order_id).first()
    if order is not None:
        emails.send_order_confirmation(order=order)
