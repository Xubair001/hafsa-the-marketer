from celery import shared_task

from .revalidation import post_revalidation


@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=3)
def revalidate_storefront_tags(tags: list[str]) -> bool:
    return post_revalidation(tags)
