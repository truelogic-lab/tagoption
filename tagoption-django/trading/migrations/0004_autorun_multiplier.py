from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("trading", "0003_alter_autorun_started_at"),
    ]

    operations = [
        migrations.AddField(
            model_name="autorun",
            name="multiplier",
            field=models.DecimalField(
                max_digits=4,
                decimal_places=2,
                default=1,
            ),
        ),
    ]
