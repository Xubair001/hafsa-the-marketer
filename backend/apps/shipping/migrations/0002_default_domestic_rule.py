from django.db import migrations


def add_domestic_rule(apps, schema_editor):
    ShippingRule = apps.get_model("shipping", "ShippingRule")
    ShippingRule.objects.get_or_create(
        country_code="PK", defaults={"name": "Pakistan", "fee_minor": 0, "is_active": True}
    )


class Migration(migrations.Migration):
    dependencies = [("shipping", "0001_initial")]
    operations = [migrations.RunPython(add_domestic_rule, migrations.RunPython.noop)]
