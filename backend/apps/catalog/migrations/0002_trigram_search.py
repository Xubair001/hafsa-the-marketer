from django.contrib.postgres.operations import TrigramExtension
from django.db import migrations


class Migration(migrations.Migration):
    """Turns on Postgres' spelling-similarity matching used by shop search."""

    dependencies = [("catalog", "0001_initial")]

    operations = [TrigramExtension()]
