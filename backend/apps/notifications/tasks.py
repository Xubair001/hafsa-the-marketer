from celery import shared_task

from . import services


@shared_task
def send_back_in_stock_alerts(variant_id: int) -> int:
    """Run after stock is added: tell shoppers who were waiting for this size."""
    return services.notify_back_in_stock(variant_id=variant_id)
