import os
from cryptography.fernet import Fernet, InvalidToken


class ProviderSecretError(Exception):
    pass


def _fernet():
    key = os.environ.get("DARJA_ENCRYPTION_KEY", "").strip()
    if not key:
        raise ProviderSecretError("DARJA_ENCRYPTION_KEY is not configured")
    try:
        return Fernet(key.encode())
    except Exception as exc:
        raise ProviderSecretError("Invalid DARJA_ENCRYPTION_KEY") from exc


def encrypt_secret(value):
    if not value:
        return ""
    return _fernet().encrypt(value.encode()).decode()


def decrypt_secret(value):
    if not value:
        return ""
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken as exc:
        raise ProviderSecretError("Unable to decrypt saved Daraja credentials") from exc
