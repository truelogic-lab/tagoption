from django.conf import settings
from django.db import models

from accounts.models import new_id


def new_deposit_id():
    return new_id("d")


class PesapalConfig(models.Model):
    """
    Single-row table caching the IPN id Pesapal returns on registration.
    In-memory caching doesn't survive Render restarts, and re-registering on
    every cold start will eventually get rate-limited.
    """
    id = models.IntegerField(primary_key=True, default=1, editable=False)
    ipn_id = models.CharField(max_length=80)
    ipn_url = models.CharField(max_length=200)
    registered_at = models.DateTimeField(auto_now=True)


class Deposit(models.Model):
    """
    One row per deposit attempt.

    Currency model:
      - `amount_cents` is what the user asked to deposit, in USD. This is
        what gets credited to their wallet, regardless of what happens to
        the exchange rate between request and confirmation.
      - `kes_charged_cents` is what Pesapal was told to charge, in KES. It
        is derived from `rate_at_deposit` at request time and never changes.
      - `rate_at_deposit` is the USD->KES rate quoted to the user. Stored so
        the transaction is auditable and FX exposure can be measured.

    A deposit is credited exactly once, gated on the state transition from
    PENDING to COMPLETED. A duplicate IPN is a no-op.
    """
    STATUS_PENDING = "pending"
    STATUS_COMPLETED = "completed"
    STATUS_FAILED = "failed"
    STATUS_REVERSED = "reversed"

    id = models.CharField(primary_key=True, max_length=40, default=new_deposit_id, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="deposits",
    )

    # USD — what the user gets credited
    amount_cents = models.BigIntegerField()

    # KES — what Pesapal was asked to charge
    kes_charged_cents = models.BigIntegerField(default=0)
    rate_at_deposit = models.DecimalField(max_digits=10, decimal_places=4, null=True, blank=True)

    currency = models.CharField(max_length=8, default="USD")
    method = models.CharField(max_length=40, blank=True, default="")
    phone = models.CharField(max_length=32, blank=True, default="")
    email = models.EmailField(blank=True, default="")

    reference = models.CharField(max_length=64, unique=True)
    order_tracking_id = models.CharField(max_length=80, unique=True, null=True, blank=True)
    provider = models.CharField(max_length=16, default="pesapal")
    checkout_request_id = models.CharField(max_length=100, unique=True, null=True, blank=True)
    merchant_request_id = models.CharField(max_length=100, blank=True, default="")
    redirect_url = models.URLField(max_length=400, blank=True, default="")
    confirmation_code = models.CharField(max_length=64, blank=True, default="")

    status = models.CharField(max_length=16, default=STATUS_PENDING)
    credited_at = models.DateTimeField(null=True, blank=True)
    last_status_payload = models.JSONField(default=dict, blank=True)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-at"]
        indexes = [
            models.Index(fields=["user", "-at"]),
            models.Index(fields=["status", "-at"]),
            models.Index(fields=["order_tracking_id"]),
        ]


class PaymentProviderConfig(models.Model):
    PROVIDERS = (("pesapal", "Pesapal"), ("daraja", "Daraja"))
    ENVIRONMENTS = (("sandbox", "Sandbox"), ("production", "Production"))
    TRANSACTION_TYPES = (
        ("CustomerPayBillOnline", "Paybill"),
        ("CustomerBuyGoodsOnline", "Till"),
    )

    id = models.IntegerField(primary_key=True, default=1, editable=False)
    active_provider = models.CharField(max_length=16, choices=PROVIDERS, default="pesapal")
    pesapal_environment = models.CharField(max_length=16, choices=ENVIRONMENTS, default="sandbox")
    pesapal_consumer_key_encrypted = models.TextField(blank=True, default="")
    pesapal_consumer_secret_encrypted = models.TextField(blank=True, default="")
    pesapal_ipn_url = models.URLField(max_length=400, blank=True, default="")
    pesapal_callback_url = models.URLField(max_length=400, blank=True, default="")
    daraja_environment = models.CharField(max_length=16, choices=ENVIRONMENTS, default="sandbox")
    daraja_transaction_type = models.CharField(
        max_length=40, choices=TRANSACTION_TYPES, default="CustomerPayBillOnline"
    )
    daraja_shortcode = models.CharField(max_length=7, blank=True, default="")
    daraja_callback_url = models.URLField(max_length=400, blank=True, default="")
    pesapal_environment = models.CharField(max_length=16, choices=ENVIRONMENTS, default="sandbox")
    pesapal_consumer_key_encrypted = models.TextField(blank=True, default="")
    pesapal_consumer_secret_encrypted = models.TextField(blank=True, default="")
    pesapal_ipn_url = models.URLField(max_length=400, blank=True, default="")
    pesapal_callback_url = models.URLField(max_length=400, blank=True, default="")
    consumer_key_encrypted = models.TextField(blank=True, default="")
    consumer_secret_encrypted = models.TextField(blank=True, default="")
    passkey_encrypted = models.TextField(blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)
