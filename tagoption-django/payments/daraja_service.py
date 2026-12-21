import base64
import logging
import time
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

from .models import PaymentProviderConfig
from .provider_secrets import decrypt_secret, ProviderSecretError

log = logging.getLogger(__name__)

TIMEOUT = 20
TOKEN_CACHE = {}


class DarajaError(Exception):
    pass


def _credentials():
    row = PaymentProviderConfig.objects.filter(id=1).first()

    if not row:
        raise DarajaError("Daraja payment settings have not been saved.")

    try:
        key = decrypt_secret(row.consumer_key_encrypted)
        secret = decrypt_secret(row.consumer_secret_encrypted)
        passkey = decrypt_secret(row.passkey_encrypted)
    except ProviderSecretError:
        log.exception("Daraja credential decryption failed")
        raise DarajaError("Daraja credentials could not be decrypted.")

    if not key or not secret or not passkey or not row.daraja_shortcode:
        raise DarajaError("Daraja credentials are incomplete.")

    environment = row.daraja_environment

    if environment == "sandbox":
        host = "https://sandbox.safaricom.co.ke"
    elif environment == "production":
        host = "https://api.safaricom.co.ke"
    else:
        raise DarajaError("Invalid Daraja environment setting.")

    return row, key, secret, passkey, host


def _response_data(response, operation):
    try:
        data = response.json()
    except ValueError:
        log.error(
            "Daraja %s returned non-JSON response: HTTP %s",
            operation,
            response.status_code,
        )
        raise DarajaError(
            "Safaricom returned an invalid response. Check the Daraja environment and credentials."
        )

    if not isinstance(data, dict):
        log.error("Daraja %s returned an unexpected response format", operation)
        raise DarajaError("Safaricom returned an unexpected response.")

    return data


def _token():
    row, key, secret, _, host = _credentials()

    cache_key = (row.daraja_environment, key)
    cached = TOKEN_CACHE.get(cache_key)

    if cached and cached["expires"] > time.time() + 60:
        return cached["token"], host

    try:
        response = requests.get(
            f"{host}/oauth/v1/generate",
            params={"grant_type": "client_credentials"},
            auth=(key, secret),
            timeout=TIMEOUT,
        )
    except requests.RequestException:
        log.exception(
            "Daraja OAuth network request failed in %s environment",
            row.daraja_environment,
        )
        raise DarajaError("Could not connect to Safaricom authentication.")

    data = _response_data(response, "OAuth")

    token = data.get("access_token")

    if not response.ok or not token:
        log.error(
            "Daraja OAuth rejected: HTTP %s, error=%s, description=%s",
            response.status_code,
            data.get("error"),
            data.get("error_description") or data.get("errorMessage"),
        )
        raise DarajaError(
            "Safaricom authentication failed. Check your Consumer Key, Consumer Secret and environment."
        )

    try:
        expires = int(data.get("expires_in", 3599))
    except (TypeError, ValueError):
        expires = 3599

    TOKEN_CACHE[cache_key] = {
        "token": token,
        "expires": time.time() + max(60, expires),
    }

    return token, host


def normalize_phone(value):
    digits = "".join(ch for ch in str(value or "") if ch.isdigit())

    if digits.startswith("0") and len(digits) == 10:
        digits = "254" + digits[1:]
    elif digits.startswith("7") and len(digits) == 9:
        digits = "254" + digits
    elif digits.startswith("1") and len(digits) == 9:
        digits = "254" + digits

    if len(digits) != 12 or not digits.startswith(("2547", "2541")):
        raise DarajaError("Enter a valid Kenyan M-Pesa number.")

    return digits


def _password(shortcode, passkey):
    timestamp = datetime.now(
        ZoneInfo("Africa/Nairobi")
    ).strftime("%Y%m%d%H%M%S")

    raw = f"{shortcode}{passkey}{timestamp}"
    password = base64.b64encode(raw.encode()).decode()

    return password, timestamp


def stk_push(*, amount, phone, reference, description):
    row, _, _, passkey, host = _credentials()

    callback_url = str(row.daraja_callback_url or "").strip()

    if not callback_url.startswith("https://"):
        raise DarajaError(
            "Configure a public HTTPS Daraja callback URL in Admin Dashboard."
        )

    phone = normalize_phone(phone)

    try:
        amount = int(amount)
    except (TypeError, ValueError):
        raise DarajaError("Invalid M-Pesa amount.")

    if amount <= 0:
        raise DarajaError("M-Pesa amount must be greater than zero.")

    token, host = _token()

    password, timestamp = _password(
        row.daraja_shortcode,
        passkey,
    )

    body = {
        "BusinessShortCode": row.daraja_shortcode,
        "Password": password,
        "Timestamp": timestamp,
        "TransactionType": row.daraja_transaction_type,
        "Amount": amount,
        "PartyA": phone,
        "PartyB": row.daraja_shortcode,
        "PhoneNumber": phone,
        "CallBackURL": callback_url,
        "AccountReference": str(reference)[:12],
        "TransactionDesc": str(description)[:13],
    }

    try:
        response = requests.post(
            f"{host}/mpesa/stkpush/v1/processrequest",
            json=body,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            timeout=TIMEOUT,
        )
    except requests.Timeout:
        log.exception("Daraja STK Push timed out")
        raise DarajaError(
            "Safaricom did not respond in time. Check your M-Pesa messages before retrying."
        )
    except requests.RequestException:
        log.exception("Daraja STK Push network request failed")
        raise DarajaError("Could not connect to Safaricom M-Pesa.")

    data = _response_data(response, "STK Push")

    response_code = str(data.get("ResponseCode", "")).strip()

    if not response.ok or response_code != "0":
        # Never log the request body, password, access token or passkey.
        log.error(
            "Daraja STK rejected: HTTP=%s, code=%s, errorCode=%s, "
            "errorMessage=%s, requestId=%s, environment=%s, transactionType=%s",
            response.status_code,
            response_code,
            data.get("errorCode"),
            data.get("errorMessage"),
            data.get("requestId"),
            row.daraja_environment,
            row.daraja_transaction_type,
        )

        raise DarajaError(
            "Safaricom rejected the M-Pesa request. Check Daraja credentials, "
            "shortcode, passkey, transaction type and environment."
        )

    checkout_id = data.get("CheckoutRequestID")
    merchant_id = data.get("MerchantRequestID")

    if not checkout_id or not merchant_id:
        log.error(
            "Daraja accepted STK request but returned missing request IDs: %s",
            {
                "checkout_present": bool(checkout_id),
                "merchant_present": bool(merchant_id),
            },
        )
        raise DarajaError(
            "Safaricom did not return a valid checkout reference."
        )

    log.info(
        "Daraja STK accepted: checkout=%s environment=%s",
        checkout_id,
        row.daraja_environment,
    )

    return {
        "checkout_request_id": checkout_id,
        "merchant_request_id": merchant_id,
        "customer_message": data.get(
            "CustomerMessage",
            "Check your phone to complete payment.",
        ),
    }


def query_stk(checkout_request_id):
    row, _, _, passkey, host = _credentials()

    token, host = _token()

    password, timestamp = _password(
        row.daraja_shortcode,
        passkey,
    )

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
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            timeout=TIMEOUT,
        )
    except requests.RequestException:
        log.exception("Daraja STK Query network request failed")
        raise DarajaError("Could not verify the M-Pesa transaction.")

    data = _response_data(response, "STK Query")

    if not response.ok:
        log.error(
            "Daraja STK Query rejected: HTTP=%s, code=%s, message=%s",
            response.status_code,
            data.get("errorCode"),
            data.get("errorMessage"),
        )
        raise DarajaError("Safaricom transaction verification failed.")

    return data
