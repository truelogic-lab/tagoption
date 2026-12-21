from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="deposit",
            name="kes_charged_cents",
            field=models.BigIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="deposit",
            name="rate_at_deposit",
            field=models.DecimalField(
                blank=True, decimal_places=4, max_digits=10, null=True
            ),
        ),
        migrations.AddField(
            model_name="deposit",
            name="provider",
            field=models.CharField(default="pesapal", max_length=16),
        ),
        migrations.AddField(
            model_name="deposit",
            name="checkout_request_id",
            field=models.CharField(
                blank=True, max_length=100, null=True, unique=True
            ),
        ),
        migrations.AddField(
            model_name="deposit",
            name="merchant_request_id",
            field=models.CharField(blank=True, default="", max_length=100),
        ),
        migrations.AlterField(
            model_name="deposit",
            name="currency",
            field=models.CharField(default="USD", max_length=8),
        ),
        migrations.CreateModel(
            name="PaymentProviderConfig",
            fields=[
                ("id", models.IntegerField(
                    default=1, editable=False, primary_key=True, serialize=False
                )),
                ("active_provider", models.CharField(
                    choices=[("pesapal", "Pesapal"), ("daraja", "Daraja")],
                    default="pesapal", max_length=16
                )),
                ("daraja_environment", models.CharField(
                    choices=[("sandbox", "Sandbox"), ("production", "Production")],
                    default="sandbox", max_length=16
                )),
                ("daraja_transaction_type", models.CharField(
                    choices=[
                        ("CustomerPayBillOnline", "Paybill"),
                        ("CustomerBuyGoodsOnline", "Till"),
                    ],
                    default="CustomerPayBillOnline", max_length=40
                )),
                ("daraja_shortcode", models.CharField(
                    blank=True, default="", max_length=7
                )),
                ("consumer_key_encrypted", models.TextField(
                    blank=True, default=""
                )),
                ("consumer_secret_encrypted", models.TextField(
                    blank=True, default=""
                )),
                ("passkey_encrypted", models.TextField(
                    blank=True, default=""
                )),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
        ),
    ]
