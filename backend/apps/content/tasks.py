from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from .models import ContactMessage


@shared_task
def notify_staff_of_message(message_id: int) -> None:
    """Email the store a copy of a new contact message. Skipped when no address is configured."""
    recipient = settings.STORE_CONTACT_EMAIL
    message = ContactMessage.objects.filter(pk=message_id).first()
    if not recipient or message is None:
        return
    send_mail(
        subject=f"New message from {message.name}",
        message="\n".join(
            [
                f"From: {message.name} <{message.email}>",
                f"Phone: {message.phone_number or 'not given'}",
                "",
                message.message,
            ]
        ),
        from_email=None,
        recipient_list=[recipient],
    )
