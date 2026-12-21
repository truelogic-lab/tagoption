from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0002_daraja_payment_provider"),
    ]

    operations = [
        migrations.AddField(
            model_name="paymentproviderconfig",
            name="daraja_callback_url",
            field=models.URLField(blank=True, default="", max_length=400),
        ),
    ]
