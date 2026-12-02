"""Contact message use cases."""

from django.db import transaction
from django.utils import timezone

from .exceptions import MessageNotFoundError
from .models import ContactMessage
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
