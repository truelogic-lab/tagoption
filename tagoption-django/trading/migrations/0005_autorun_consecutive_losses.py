from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("trading", "0004_autorun_multiplier"),
    ]

    operations = [
        migrations.AddField(
            model_name="autorun",
            name="consecutive_losses",
            field=models.IntegerField(default=0),
        ),
    ]
