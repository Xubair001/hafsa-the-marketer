"""Contact message use cases."""

from django.db import transaction
from django.utils import timezone

from apps.core.revalidation import request_storefront_refresh

from .exceptions import MessageNotFoundError
from .models import Banner, ContactMessage, PageContent
from .tasks import notify_staff_of_message


def submit_message(
    *, name: str, email: str, message: str, phone_number: str = ""
) -> ContactMessage:
    created = ContactMessage.objects.create(
        name=name.strip(), email=email.lower(), phone_number=phone_number, message=message.strip()
    )
    transaction.on_commit(lambda: notify_staff_of_message.delay(created.pk))
    return created


def set_resolved(*, message: ContactMessage | None, resolved: bool, actor) -> ContactMessage:
    """Mark a message as handled (or reopen it), recording who and when."""
    if message is None:
        raise MessageNotFoundError("That message no longer exists.")
    message.is_resolved = resolved
    message.resolved_at = timezone.now() if resolved else None
    message.resolved_by = actor if resolved else None
    message.save(update_fields=["is_resolved", "resolved_at", "resolved_by", "updated_at"])
    return message


def _refresh_banners() -> None:
    request_storefront_refresh(["banners"])


def create_banner(*, image=None, **fields) -> Banner:
    banner = Banner.objects.create(**fields)
    if image is not None:
        banner.image = image
        banner.save(update_fields=["image", "updated_at"])
    _refresh_banners()
    return banner


def update_banner(*, banner: Banner, image=None, remove_image: bool = False, **fields) -> Banner:
    for name, value in fields.items():
        setattr(banner, name, value)
    if image is not None:
        banner.image = image
    elif remove_image:
        banner.image = ""
    banner.save()
    _refresh_banners()
    return banner


def delete_banner(*, banner: Banner) -> None:
    banner.delete()
    _refresh_banners()


def save_page(*, slug: str, title: str, description: str, body: str) -> PageContent:
    page, _ = PageContent.objects.update_or_create(
        slug=slug, defaults={"title": title, "description": description, "body": body}
    )
    request_storefront_refresh([f"page:{slug}"])
    return page


def revert_page(*, slug: str) -> None:
    """Go back to the built-in wording."""
    PageContent.objects.filter(slug=slug).delete()
    request_storefront_refresh([f"page:{slug}"])
