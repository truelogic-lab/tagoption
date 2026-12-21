from urllib.parse import urlparse

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from adminapi.audit import record
from adminapi.permissions import require_admin

from .models import PaymentProviderConfig
from .provider_secrets import encrypt_secret, ProviderSecretError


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
    }


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
@require_admin
def payment_settings(request):
    row, _ = PaymentProviderConfig.objects.get_or_create(id=1)

    if request.method == "GET":
        return Response(_settings_payload(row))

    provider = str(request.data.get("activeProvider", row.active_provider)).strip().lower()
    environment = str(request.data.get("darajaEnvironment", row.daraja_environment)).strip().lower()
    transaction_type = str(
        request.data.get("transactionType", row.daraja_transaction_type)
    ).strip()
    shortcode = str(request.data.get("shortcode", row.daraja_shortcode)).strip()
    callback_url = str(request.data.get("callbackUrl", row.daraja_callback_url)).strip()

    if provider not in ("pesapal", "daraja"):
        return Response({"error": "Invalid payment provider"}, status=400)
    if environment not in ("sandbox", "production"):
        return Response({"error": "Invalid Daraja environment"}, status=400)
    if transaction_type not in ("CustomerPayBillOnline", "CustomerBuyGoodsOnline"):
        return Response({"error": "Choose Paybill or Till"}, status=400)
    if shortcode and (not shortcode.isdigit() or not 5 <= len(shortcode) <= 7):
        return Response({"error": "Shortcode must contain 5 to 7 digits"}, status=400)
    if callback_url:
        parsed_callback = urlparse(callback_url)
        if parsed_callback.scheme != "https" or not parsed_callback.netloc:
            return Response({"error": "Callback URL must be a valid public HTTPS URL"}, status=400)

    try:
        secrets = {}
        for field, column in (
            ("consumerKey", "consumer_key_encrypted"),
            ("consumerSecret", "consumer_secret_encrypted"),
            ("passkey", "passkey_encrypted"),
        ):
            value = str(request.data.get(field) or "").strip()
            if value:
                secrets[column] = encrypt_secret(value)

        if provider == "daraja":
            if not shortcode:
                return Response({"error": "Daraja shortcode is required"}, status=400)
            if not callback_url:
                return Response({"error": "Daraja callback URL is required"}, status=400)
            if not (row.consumer_key_encrypted or secrets.get("consumer_key_encrypted")):
                return Response({"error": "Daraja Consumer Key is required"}, status=400)
            if not (row.consumer_secret_encrypted or secrets.get("consumer_secret_encrypted")):
                return Response({"error": "Daraja Consumer Secret is required"}, status=400)
            if not (row.passkey_encrypted or secrets.get("passkey_encrypted")):
                return Response({"error": "Daraja Passkey is required"}, status=400)

        row.active_provider = provider
        row.daraja_environment = environment
        row.daraja_transaction_type = transaction_type
        row.daraja_shortcode = shortcode
        row.daraja_callback_url = callback_url
        for column, value in secrets.items():
            setattr(row, column, value)
        row.save()

    except ProviderSecretError as exc:
        return Response({"error": str(exc)}, status=503)

    record(request.user, "payment.provider.update", metadata={
        "activeProvider": provider,
        "darajaEnvironment": environment,
        "transactionType": transaction_type,
        "shortcode": shortcode,
    })
    return Response(_settings_payload(row))
