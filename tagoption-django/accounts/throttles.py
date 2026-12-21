"""
Throttle classes that key on the true client IP.

Behind Cloudflare, `REMOTE_ADDR` is the edge IP, so the default AnonRateThrottle
either never fires (each request appears to come from a different edge) or
fires globally and locks out every user at once. The real client is in
CF-Connecting-IP, with X-Forwarded-For as a fallback.
"""
import ipaddress
from django.conf import settings
from rest_framework.throttling import AnonRateThrottle


class ClientIPThrottleMixin:
    def get_ident(self, request):
        # Forwarded headers are client-controlled unless the origin is
        # restricted to trusted proxy traffic.
        if settings.TRUST_CF_CONNECTING_IP:
            candidate = request.META.get("HTTP_CF_CONNECTING_IP", "").strip()
            try:
                return str(ipaddress.ip_address(candidate))
            except ValueError:
                pass

        return request.META.get("REMOTE_ADDR", "unknown")


class LoginThrottle(ClientIPThrottleMixin, AnonRateThrottle):
    scope = "auth_login"


class SignupThrottle(ClientIPThrottleMixin, AnonRateThrottle):
    scope = "auth_signup"


class RefreshThrottle(ClientIPThrottleMixin, AnonRateThrottle):
    scope = "auth_refresh"
