"""
Deterministic synthetic market feed.

All workers calculate identical prices for the same market and timestamp.
No in-memory state, random client outcomes, or database writes are required.
These are synthetic instruments, not exchange or broker price feeds.
"""

import hashlib
import time
import math
from decimal import Decimal

TICK_MS = 900
HISTORY_LEN = 200
CLIENT_HISTORY = 80

VOLATILITY = {
    "R_10": 0.0030,
    "R_25": 0.0065,
    "R_50": 0.0110,
    "R_75": 0.0160,
    "R_100": 0.0220,
}

BOOM_CRASH = {
    "BOOM500": 500,
    "BOOM1K": 1000,
    "CRASH500": 500,
    "CRASH1K": 1000,
}

JUMP = {
    "JD10": 10,
    "JD25": 25,
    "JD50": 50,
}


def _bucket(t=None):
    now = time.time() if t is None else t
    return int(now * 1000 // TICK_MS)


def _unit(symbol, n):
    raw = hashlib.sha256(
        f"{symbol}:{n}".encode("utf-8")
    ).digest()
    return int.from_bytes(raw[:8], "big") / float(1 << 64)


def _osc(symbol, bucket, window, name):
    k = bucket // window
    fraction = (bucket % window) / window

    a = _unit(f"{symbol}:{name}", k) * 2 - 1
    b = _unit(f"{symbol}:{name}", k + 1) * 2 - 1

    return a + (b - a) * fraction


def _smooth_price(symbol, base, bucket, band):
    slow = _osc(symbol, bucket, 60, "slow")
    fast = _osc(symbol, bucket, 9, "fast")
    medium = _osc(symbol, bucket, 24, "medium")

    movement = (
        slow * 0.55 +
        medium * 0.30 +
        fast * 0.15
    ) * band

    return base * (1 + movement)


def _spike_offset(symbol, bucket, base, interval, direction):
    """
    Deterministic rare spikes with a short decay tail.
    Boom spikes upward; Crash spikes downward.
    """
    offset = 0.0

    for age in range(9):
        event_bucket = bucket - age

        if _unit(f"{symbol}:event", event_bucket) < (1 / interval):
            size = 0.003 + (
                _unit(f"{symbol}:size", event_bucket) * 0.006
            )
            decay = math.exp(-age / 2.2)
            offset += direction * base * size * decay

    return offset


def _price_at(symbol, base, bucket):
    base_f = float(base)

    if symbol in VOLATILITY:
        band = VOLATILITY[symbol]
        price = _smooth_price(symbol, base_f, bucket, band)

    elif symbol in BOOM_CRASH:
        price = _smooth_price(symbol, base_f, bucket, 0.004)

        direction = 1 if symbol.startswith("BOOM") else -1
        interval = BOOM_CRASH[symbol]

        price += _spike_offset(
            symbol, bucket, base_f, interval, direction
        )

    elif symbol in JUMP:
        price = _smooth_price(symbol, base_f, bucket, 0.005)
        interval = JUMP[symbol]

        for age in range(7):
            event_bucket = bucket - age

            if _unit(f"{symbol}:jump", event_bucket) < (1 / interval):
                magnitude = base_f * (
                    0.002 + _unit(
                        f"{symbol}:jump-size", event_bucket
                    ) * 0.004
                )
                direction = (
                    1 if _unit(
                        f"{symbol}:jump-direction", event_bucket
                    ) >= 0.5 else -1
                )
                price += direction * magnitude * math.exp(-age / 2.0)

    elif symbol == "STEP":
        raw = _smooth_price(symbol, base_f, bucket, 0.012)
        step_size = base_f * 0.0005
        price = round(raw / step_size) * step_size

    elif symbol in ("RB100", "RB200"):
        width = 0.008 if symbol == "RB100" else 0.016
        raw = _smooth_price(symbol, base_f, bucket, width)
        price = max(
            base_f * (1 - width),
            min(base_f * (1 + width), raw)
        )

    else:
        price = _smooth_price(symbol, base_f, bucket, 0.02)

    # Keep every instrument above zero.
    price = max(price, base_f * 0.01)

    return Decimal(f"{price:.2f}")


def snapshot(symbol, base, history_len=HISTORY_LEN, at=None):
    bucket = _bucket(at)
    price = _price_at(symbol, base, bucket)

    history = [
        float(_price_at(symbol, base, bucket - i))
        for i in range(history_len - 1, -1, -1)
    ]

    change = float((price - base) / base * 100)

    return {
        "price": float(price),
        "change": round(change, 2),
        "lastDigit": abs(int(price * 100)) % 10,
        "history": history[-CLIENT_HISTORY:],
    }
