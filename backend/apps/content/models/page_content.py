from django.db import models

from apps.core.models import TimeStampedModel


class PageContent(TimeStampedModel):
    """The owner's own wording for an information page. No row means the built-in text is used."""

    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=120)
    description = models.CharField(max_length=240, blank=True)
    # Plain text: "## Heading", "- item" lines for lists, blank lines between paragraphs.
    body = models.TextField()

    def __str__(self) -> str:
        return self.title
