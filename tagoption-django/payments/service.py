"""
Pesapal API 3.0 adapter.
Credentials are read from encrypted admin settings when configured.
Environment variables remain supported as a fallback.
"""

import logging
import time

import requests
from django.conf import settings

from .models import PesapalConfig, PaymentProviderConfig
from .provider_secrets import decrypt_secret, ProviderSecretError

log = logging.getLogger(__name__)

_TOKEN_CACHE = {}
_TIMEOUT = 10
_TOKEN_TTL = 4 * 60


class PesapalError(Exception):
    pass


def _config():
    return PaymentProviderConfig.objects.filter(id=1).first()


def _credentials(row=None):
    row = row if row is not None else _config()
    try:
        if row and row.pesapal_consumer_key_encrypted and row.pesapal_consumer_secret_encrypted:
            return (
                decrypt_secret(row.pesapal_consumer_key_encrypted),
                decrypt_secret(row.pesapal_consumer_secret_encrypted),
            )
    except ProviderSecretError as exc:
        raise PesapalError(str(exc)) from exc

    return (
        getattr(settings, "PESAPAL_CONSUMER_KEY", ""),
        getattr(settings, "PESAPAL_CONSUMER_SECRET", ""),
    )


def _base(row=None):
    row = row if row is not None else _config()

    # Admin-selected environment applies when admin credentials are configured.
    if row and row.pesapal_consumer_key_encrypted and row.pesapal_consumer_secret_encrypted:
        if row.pesapal_environment == "production":
            return "https://pay.pesapal.com/v3"
        return "https://cybqa.pesapal.com/pesapalv3"

    # Preserve existing environment-variable deployments.
    configured_base = getattr(settings, "PESAPAL_BASE_URL", "")
    if configured_base:
        return configured_base.rstrip("/")

    if row and row.pesapal_environment == "production":
        return "https://pay.pesapal.com/v3"
    return "https://cybqa.pesapal.com/pesapalv3"


def _ipn_url():
    row = _config()
    return (
        row.pesapal_ipn_url if row and row.pesapal_ipn_url
        else getattr(settings, "PESAPAL_IPN_URL", "")
    )


def _callback_url():
    row = _config()
    return (
        row.pesapal_callback_url if row and row.pesapal_callback_url
        else getattr(settings, "PESAPAL_CALLBACK_URL", "")
    )


def request_token():
    row = _config()
    base_url = _base(row)
    consumer_key, consumer_secret = _credentials(row)

    if not consumer_key or not consumer_secret:
        raise PesapalError("Pesapal credentials not configured")

    # A token is valid only for the exact environment and credential pair.
    cache_key = (base_url, consumer_key, consumer_secret)
    now = time.time()
    cached = _TOKEN_CACHE.get(cache_key)

    if cached and cached["expires_at"] > now + 30:
        return cached["value"]

    try:
        response = requests.post(
            f"{base_url}/api/Auth/RequestToken",
            json={
                "consumer_key": consumer_key,
                "consumer_secret": consumer_secret,
            },
            headers={"Content-Type": "application/json", "Accept": "application/json"},
            timeout=_TIMEOUT,
        )
    except requests.RequestException as exc:
        raise PesapalError(f"Auth request failed: {exc}") from exc

    try:
        data = response.json() if response.content else {}
    except ValueError as exc:
        raise PesapalError("Pesapal returned an invalid authentication response") from exc

    if not response.ok or not data.get("token"):
        raise PesapalError(
            data.get("message") or f"Pesapal auth failed ({response.status_code})"
        )

    token = data["token"]
    _TOKEN_CACHE[cache_key] = {
        "value": token,
        "expires_at": now + _TOKEN_TTL,
    }
    return token


def _authed(method, path, json_body=None):
    row = _config()
    base_url = _base(row)
    token = request_token()

    try:
        response = requests.request(
            method,
            f"{base_url}{path}",
            json=json_body,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": f"Bearer {token}",
            },
            timeout=_TIMEOUT,
        )
    except requests.RequestException as exc:
        raise PesapalError(f"{path} request failed: {exc}") from exc

    try:
        data = response.json() if response.content else {}
    except ValueError as exc:
        raise PesapalError("Pesapal returned an invalid response") from exc

    if not response.ok:
        error = data.get("error") or {}
        message = data.get("message") or error.get("message")
        raise PesapalError(message or f"Pesapal request failed ({response.status_code})")
    return data


def ensure_ipn():
    url = _ipn_url()
    if not url:
        raise PesapalError("Pesapal IPN URL not configured")

    base_url = _base()
    existing = PesapalConfig.objects.filter(id=1).first()

    # Never reuse an IPN registration from a different Pesapal environment.
    if existing and existing.ipn_url == url and existing.base_url == base_url:
        return existing.ipn_id

    data = _authed(
        "POST",
        "/api/URLSetup/RegisterIPN",
        {
            "url": url,
            "ipn_notification_type": getattr(settings, "PESAPAL_IPN_TYPE", "GET"),
        },
    )

    ipn_id = data.get("ipn_id")
    if not ipn_id:
        raise PesapalError(
            (data.get("error") or {}).get("message") or "IPN registration failed"
        )

    PesapalConfig.objects.update_or_create(
        id=1,
        defaults={
            "ipn_id": ipn_id,
            "ipn_url": url,
            "base_url": base_url,
        },
    )
    log.info("Pesapal IPN registered for configured environment")
    return ipn_id


def submit_order(*, reference, amount, currency, description, email, phone,
                 first_name="Customer", last_name="TagOption"):
    ipn_id = ensure_ipn()
    callback_url = _callback_url()
    if not callback_url:
        raise PesapalError("Pesapal callback URL not configured")

    body = {
        "id": reference,
        "currency": currency,
        "amount": float(amount),
        "description": description,
        "callback_url": callback_url,
        "notification_id": ipn_id,
        "billing_address": {
            "email_address": email or "customer@tagoption.ke",
            "phone_number": phone or "",
            "country_code": "KE",
            "first_name": first_name,
            "middle_name": "",
            "last_name": last_name,
            "line_1": "",
            "line_2": "",
            "city": "",
            "state": "",
            "postal_code": "",
            "zip_code": "",
        },
    }

    data = _authed("POST", "/api/Transactions/SubmitOrderRequest", body)
    return {
        "redirect_url": data.get("redirect_url", ""),
        "order_tracking_id": data.get("order_tracking_id", ""),
        "merchant_reference": data.get("merchant_reference", reference),
        "raw": data,
    }


def get_status(order_tracking_id):
    data = _authed(
        "GET",
        f"/api/Transactions/GetTransactionStatus?orderTrackingId={order_tracking_id}",
    )
    return {
        "status_code": data.get("status_code"),
        "payment_status_description": data.get("payment_status_description"),
        "amount": float(data.get("amount") or 0),
        "currency": data.get("currency"),
        "payment_method": data.get("payment_method"),
        "merchant_reference": data.get("merchant_reference"),
        "confirmation_code": data.get("confirmation_code"),
        "raw": data,
    }


def is_completed(description):
    return str(description or "").upper() == "COMPLETED"


def is_failed(description):
    return str(description or "").upper() in ("FAILED", "INVALID", "REVERSED")
