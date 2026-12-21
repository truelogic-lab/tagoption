import base64
import logging
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from django.conf import settings

from .models import PaymentProviderConfig
from .provider_secrets import decrypt_secret, ProviderSecretError

log = logging.getLogger(__name__)
TIMEOUT = 12
TOKEN_CACHE = {}


class DarajaError(Exception):
    pass


def _credentials():
    row = PaymentProviderConfig.objects.filter(id=1).first()
    if not row:
        raise DarajaError("Daraja settings are missing")
    try:
        key = decrypt_secret(row.consumer_key_encrypted)
        secret = decrypt_secret(row.consumer_secret_encrypted)
        passkey = decrypt_secret(row.passkey_encrypted)
    except ProviderSecretError as exc:
        raise DarajaError(str(exc)) from exc
    if not all((key, secret, passkey, row.daraja_shortcode)):
        raise DarajaError("Daraja credentials are incomplete")
    host = (
        "https://sandbox.safaricom.co.ke"
        if row.daraja_environment == "sandbox"
        else "https://api.safaricom.co.ke"
    )
    return row, key, secret, passkey, host


def _token():
    row, key, secret, _, host = _credentials()
    cache_key = (row.daraja_environment, key)
    cached = TOKEN_CACHE.get(cache_key)
    import time
    if cached and cached["expires"] > time.time() + 30:
        return cached["token"], host

    try:
        response = requests.get(
            f"{host}/oauth/v1/generate",
            params={"grant_type": "client_credentials"},
            auth=(key, secret),
            timeout=TIMEOUT,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise DarajaError("Could not authenticate with Safaricom") from exc

    token = data.get("access_token")
    if not response.ok or not token:
        raise DarajaError("Safaricom authentication failed")
    TOKEN_CACHE[cache_key] = {
        "token": token,
        "expires": time.time() + int(data.get("expires_in", 3599)),
    }
    return token, host


def _password(shortcode, passkey):
    timestamp = datetime.now(ZoneInfo("Africa/Nairobi")).strftime("%Y%m%d%H%M%S")
    raw = f"{shortcode}{passkey}{timestamp}"
    return base64.b64encode(raw.encode()).decode(), timestamp


def normalize_phone(value):
    digits = "".join(ch for ch in str(value or "") if ch.isdigit())
    if digits.startswith("0") and len(digits) == 10:
        digits = "254" + digits[1:]
    elif digits.startswith("7") and len(digits) == 9:
        digits = "254" + digits
    elif digits.startswith("1") and len(digits) == 9:
        digits = "254" + digits
    if len(digits) != 12 or not digits.startswith(("2547", "2541")):
        raise DarajaError("Enter a valid Kenyan M-Pesa number")
    return digits


def stk_push(*, amount, phone, reference, description):
    row, _, _, passkey, host = _credentials()
    if not row.daraja_callback_url.startswith("https://"):
        raise DarajaError("Configure a public HTTPS callback URL in Admin Dashboard")

    phone = normalize_phone(phone)
    amount = int(amount)
    if amount <= 0:
        raise DarajaError("Invalid M-Pesa amount")

    token, host = _token()
    password, timestamp = _password(row.daraja_shortcode, passkey)
    body = {
        "BusinessShortCode": row.daraja_shortcode,
        "Password": password,
        "Timestamp": timestamp,
        "TransactionType": row.daraja_transaction_type,
        "Amount": amount,
        "PartyA": phone,
        "PartyB": row.daraja_shortcode,
        "PhoneNumber": phone,
        "CallBackURL": row.daraja_callback_url,
        "AccountReference": reference[:12],
        "TransactionDesc": description[:13],
    }

    try:
        response = requests.post(
            f"{host}/mpesa/stkpush/v1/processrequest",
            json=body,
            headers={"Authorization": f"Bearer {token}"},
            timeout=TIMEOUT,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise DarajaError("Safaricom STK Push request failed") from exc

    if not response.ok or str(data.get("ResponseCode")) != "0":
        log.warning("Daraja STK request rejected: %s", data.get("errorMessage", "unknown"))
        raise DarajaError("Safaricom could not start the M-Pesa request")
    return {
        "checkout_request_id": data.get("CheckoutRequestID", ""),
        "merchant_request_id": data.get("MerchantRequestID", ""),
        "customer_message": data.get("CustomerMessage", "Check your phone to complete payment."),
    }


def query_stk(checkout_request_id):
    row, _, _, passkey, host = _credentials()
    token, host = _token()
    password, timestamp = _password(row.daraja_shortcode, passkey)
    body = {
        "BusinessShortCode": row.daraja_shortcode,
        "Password": password,
        "Timestamp": timestamp,
        "CheckoutRequestID": checkout_request_id,
    }
    try:
        response = requests.post(
            f"{host}/mpesa/stkpushquery/v1/query",
            json=body,
            headers={"Authorization": f"Bearer {token}"},
            timeout=TIMEOUT,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise DarajaError("Could not verify the M-Pesa transaction") from exc
    if not response.ok:
        raise DarajaError("Safaricom transaction verification failed")
    return data
