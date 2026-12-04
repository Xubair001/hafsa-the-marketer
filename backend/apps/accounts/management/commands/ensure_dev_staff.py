"""Create or reset a staff login for local development and browser tests (DEBUG only)."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User


class Command(BaseCommand):
    help = "Create or reset a staff account (development only)."

    def add_arguments(self, parser) -> None:
        parser.add_argument("--email", required=True)
        parser.add_argument("--password", required=True)

    def handle(self, *args, **options) -> None:
        if not settings.DEBUG:
            raise CommandError(
                "Refusing to create a known-password staff account while DEBUG is off."
            )
        user, created = User.objects.get_or_create(
            email=options["email"].lower(),
            defaults={"full_name": "Dev Staff", "is_staff": True, "staff_role": "owner"},
        )
        user.is_staff = True
        user.staff_role = "owner"
        user.is_active = True
        user.set_password(options["password"])
        user.save()
        self.stdout.write(
            self.style.SUCCESS(f"{'Created' if created else 'Reset'} staff {user.email}.")
        )
