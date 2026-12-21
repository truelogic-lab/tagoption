from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("payments", "0003_paymentproviderconfig_daraja_callback_url"),
    ]

    operations = [
        migrations.AddField(
            model_name="paymentproviderconfig",
            name="pesapal_environment",
            field=models.CharField(
                choices=[("sandbox", "Sandbox"), ("production", "Production")],
                default="sandbox", max_length=16,
            ),
        ),
        migrations.AddField(
            model_name="paymentproviderconfig",
            name="pesapal_consumer_key_encrypted",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="paymentproviderconfig",
            name="pesapal_consumer_secret_encrypted",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="paymentproviderconfig",
            name="pesapal_ipn_url",
            field=models.URLField(blank=True, default="", max_length=400),
        ),
        migrations.AddField(
            model_name="paymentproviderconfig",
            name="pesapal_callback_url",
            field=models.URLField(blank=True, default="", max_length=400),
        ),
    ]
