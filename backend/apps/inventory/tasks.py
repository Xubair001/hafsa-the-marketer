from celery import shared_task

from . import services


@shared_task
def release_expired_reservations() -> int:
    """Scheduled job: free stock held by abandoned checkouts."""
    return services.release_expired_reservations()
