from django.db import migrations


MARKET_IDS = [
    "R_10",
    "R_25",
    "R_50",
    "R_75",
    "R_100",
    "BOOM500",
    "BOOM1K",
    "CRASH500",
    "CRASH1K",
    "STEP",
    "RB100",
    "RB200",
    "JD10",
    "JD25",
    "JD50",
]


def enable_markets(apps, schema_editor):
    Market = apps.get_model("markets", "Market")
    Market.objects.filter(id__in=MARKET_IDS).update(enabled=True)


class Migration(migrations.Migration):
    dependencies = [
        ("markets", "0002_seed_markets"),
    ]

    operations = [
        migrations.RunPython(
            enable_markets,
            migrations.RunPython.noop,
        ),
    ]
