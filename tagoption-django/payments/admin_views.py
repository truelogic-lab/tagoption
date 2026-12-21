import os
from urllib.parse import urlparse

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from adminapi.audit import record
from adminapi.permissions import require_admin

from .models import PaymentProviderConfig
from .provider_secrets import encrypt_secret, ProviderSecretError


def _valid_https(value):
    if not value:
        return False
    parsed = urlparse(value)
    return parsed.scheme == "https" and bool(parsed.netloc)



def _detected_daraja_callback(request):
    """
    Build the public Daraja callback URL.
    Explicit environment configuration takes priority, followed by Render.
    """
    configured = (
        os.getenv("DARAJA_CALLBACK_URL", "").strip()
        or os.getenv("RENDER_EXTERNAL_URL", "").strip()
    )

    if configured:
        parsed = urlparse(configured)
        if parsed.scheme == "https" and parsed.netloc:
            return f"{configured.rstrip('/')}/payments/daraja/callback"

    return request.build_absolute_uri(
        "/payments/daraja/callback"
    )

def _settings_payload(row):
    return {
        "activeProvider": row.active_provider,
        "darajaEnvironment": row.daraja_environment,
        "transactionType": row.daraja_transaction_type,
        "shortcode": row.daraja_shortcode,
        "callbackUrl": row.daraja_callback_url,
        "consumerKeySet": bool(row.consumer_key_encrypted),
        "consumerSecretSet": bool(row.consumer_secret_encrypted),
        "passkeySet": bool(row.passkey_encrypted),
        "pesapalEnvironment": row.pesapal_environment,
        "pesapalConsumerKeySet": bool(row.pesapal_consumer_key_encrypted),
        "pesapalConsumerSecretSet": bool(row.pesapal_consumer_secret_encrypted),
        "pesapalIpnUrl": row.pesapal_ipn_url,
        "pesapalCallbackUrl": row.pesapal_callback_url,
    }


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
@require_admin
def payment_settings(request):
    row, _ = PaymentProviderConfig.objects.get_or_create(id=1)

    if request.method == "GET":
        if not row.daraja_callback_url:
            row.daraja_callback_url = _detected_daraja_callback(request)
            row.save(update_fields=["daraja_callback_url", "updated_at"])
        return Response(_settings_payload(row))

    provider = str(request.data.get("activeProvider", row.active_provider)).strip().lower()
    daraja_environment = str(request.data.get("darajaEnvironment", row.daraja_environment)).strip().lower()
    transaction_type = str(request.data.get("transactionType", row.daraja_transaction_type)).strip()
    shortcode = str(request.data.get("shortcode", row.daraja_shortcode)).strip()
    daraja_callback = str(
        request.data.get("callbackUrl") or row.daraja_callback_url or ""
    ).strip()

    if not daraja_callback:
        daraja_callback = _detected_daraja_callback(request)

    pesapal_environment = str(request.data.get("pesapalEnvironment", row.pesapal_environment)).strip().lower()
    pesapal_ipn_url = str(request.data.get("pesapalIpnUrl", row.pesapal_ipn_url)).strip()
    pesapal_callback_url = str(request.data.get("pesapalCallbackUrl", row.pesapal_callback_url)).strip()

    if provider not in ("pesapal", "daraja"):
        return Response({"error": "Invalid payment provider"}, status=400)

    if daraja_environment not in ("sandbox", "production"):
        return Response({"error": "Invalid Daraja environment"}, status=400)

    if pesapal_environment not in ("sandbox", "production"):
        return Response({"error": "Invalid Pesapal environment"}, status=400)

    if transaction_type not in ("CustomerPayBillOnline", "CustomerBuyGoodsOnline"):
        return Response({"error": "Choose Paybill or Till"}, status=400)

    if shortcode and (not shortcode.isdigit() or not 5 <= len(shortcode) <= 7):
        return Response({"error": "Shortcode must contain 5 to 7 digits"}, status=400)

    if daraja_callback and not _valid_https(daraja_callback):
        return Response({"error": "Daraja callback URL must use HTTPS"}, status=400)

    if pesapal_ipn_url and not _valid_https(pesapal_ipn_url):
        return Response({"error": "Pesapal IPN URL must use HTTPS"}, status=400)

    if pesapal_callback_url and not _valid_https(pesapal_callback_url):
        return Response({"error": "Pesapal callback URL must use HTTPS"}, status=400)

    try:
        secrets = {}
        secret_fields = (
            ("consumerKey", "consumer_key_encrypted"),
            ("consumerSecret", "consumer_secret_encrypted"),
            ("passkey", "passkey_encrypted"),
            ("pesapalConsumerKey", "pesapal_consumer_key_encrypted"),
            ("pesapalConsumerSecret", "pesapal_consumer_secret_encrypted"),
        )

        for request_field, model_field in secret_fields:
            value = str(request.data.get(request_field) or "").strip()
            if value:
                secrets[model_field] = encrypt_secret(value)

        if provider == "daraja":
            if not shortcode:
                return Response({"error": "Daraja shortcode is required"}, status=400)
            if not daraja_callback:
                return Response({"error": "Daraja callback URL is required"}, status=400)
            for field, label in (
                ("consumer_key_encrypted", "Daraja Consumer Key"),
                ("consumer_secret_encrypted", "Daraja Consumer Secret"),
                ("passkey_encrypted", "Daraja Passkey"),
            ):
                if not (getattr(row, field) or secrets.get(field)):
                    return Response({"error": f"{label} is required"}, status=400)

        if provider == "pesapal":
            if not pesapal_ipn_url:
                return Response({"error": "Pesapal IPN URL is required"}, status=400)
            if not pesapal_callback_url:
                return Response({"error": "Pesapal callback URL is required"}, status=400)
            for field, label in (
                ("pesapal_consumer_key_encrypted", "Pesapal Consumer Key"),
                ("pesapal_consumer_secret_encrypted", "Pesapal Consumer Secret"),
            ):
                if not (getattr(row, field) or secrets.get(field)):
                    return Response({"error": f"{label} is required"}, status=400)

        row.active_provider = provider
        row.daraja_environment = daraja_environment
        row.daraja_transaction_type = transaction_type
        row.daraja_shortcode = shortcode
        row.daraja_callback_url = daraja_callback
        row.pesapal_environment = pesapal_environment
        row.pesapal_ipn_url = pesapal_ipn_url
        row.pesapal_callback_url = pesapal_callback_url

        for field, encrypted_value in secrets.items():
            setattr(row, field, encrypted_value)

        row.save()

    except ProviderSecretError as exc:
        return Response({"error": str(exc)}, status=503)

    record(request.user, "payment.provider.update", metadata={
        "activeProvider": provider,
        "darajaEnvironment": daraja_environment,
        "pesapalEnvironment": pesapal_environment,
        "transactionType": transaction_type,
        "shortcode": shortcode,
    })

    return Response(_settings_payload(row))
