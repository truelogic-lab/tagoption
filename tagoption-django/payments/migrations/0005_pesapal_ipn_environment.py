from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0004_pesapal_admin_credentials"),
    ]

    operations = [
        migrations.AddField(
            model_name="pesapalconfig",
            name="base_url",
            field=models.CharField(blank=True, default="", max_length=200),
        ),
    ]
