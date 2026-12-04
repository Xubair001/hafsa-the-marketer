from django.db.models import Q, QuerySet

from .models import Banner, ContactMessage, PageContent, Redirect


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


def list_active_banners() -> QuerySet[Banner]:
    return Banner.objects.filter(is_active=True)


def list_banners() -> QuerySet[Banner]:
    return Banner.objects.all()


def get_banner(*, banner_id: int) -> Banner | None:
    return Banner.objects.filter(pk=banner_id).first()


def get_page(*, slug: str) -> PageContent | None:
    return PageContent.objects.filter(slug=slug).first()


def list_pages() -> QuerySet[PageContent]:
    return PageContent.objects.all()


def find_redirect(*, path: str) -> Redirect | None:
    return Redirect.objects.filter(from_path=path.rstrip("/") or "/").first()


def list_redirects() -> QuerySet[Redirect]:
    return Redirect.objects.all()


def get_redirect(*, redirect_id: int) -> Redirect | None:
    return Redirect.objects.filter(pk=redirect_id).first()
