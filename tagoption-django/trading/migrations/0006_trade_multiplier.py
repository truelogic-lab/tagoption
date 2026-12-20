from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("trading", "0005_autorun_consecutive_losses"),
    ]

    operations = [
        migrations.AddField(
            model_name="trade",
            name="multiplier",
            field=models.DecimalField(
                max_digits=4,
                decimal_places=2,
                default=1,
            ),
        ),
    ]
