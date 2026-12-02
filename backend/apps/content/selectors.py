from django.db.models import Q, QuerySet

from .models import ContactMessage


def list_messages(*, state: str = "", search: str = "") -> QuerySet[ContactMessage]:
    queryset = ContactMessage.objects.all()
    if state == "open":
        queryset = queryset.filter(is_resolved=False)
    elif state == "resolved":
        queryset = queryset.filter(is_resolved=True)
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search) | Q(email__icontains=search) | Q(message__icontains=search)
        )
    return queryset


def get_message(*, message_id: int) -> ContactMessage | None:
    return ContactMessage.objects.filter(pk=message_id).first()


def count_open_messages() -> int:
    return ContactMessage.objects.filter(is_resolved=False).count()
