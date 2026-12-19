"""
Settlement engine. Single source of truth for win rate, payout multiplier,
and the arithmetic used to open and settle trades. Every trade records the
values that were applied so the ledger is auditable.

Values come from config_api, which reads a DB override if present and falls
back to settings otherwise. `settings.WIN_RATE` / `settings.PAYOUT_MULT` are
the defaults, not the live values — changing them requires an admin override
or a settings change and redeploy.
"""

import random
import re
from decimal import Decimal

from django.conf import settings


def _platform_config():
    from config_api.service import get_config
    return get_config()


def effective_win_rate(user):
    if user is not None and user.win_rate_override is not None:
        return Decimal(user.win_rate_override), "user-override"
    win_rate, _ = _platform_config()
    return win_rate, "platform"


def effective_payout_mult():
    _, payout = _platform_config()
    return payout


def roll_outcome(win_rate):
    return "won" if random.random() < float(win_rate) else "lost"


def profit_cents(stake_cents, payout_mult=None):
    if payout_mult is None:
        payout_mult = effective_payout_mult()
    return int(round(stake_cents * float(payout_mult)))


def to_cents(amount):
    return int(round(float(amount) * 100))


def from_cents(cents):
    return cents / 100



def resolve_contract_outcome(contract, market_name, win_rate=None, at=None):
    """
    Resolve Even/Odd from the deterministic market tick at the supplied time.
    Only digits 1-9 qualify. Zero loses both contracts.
    Other contract types retain configured win-rate settlement.
    """
    from markets.feed import snapshot
    from markets.models import Market

    side = str(contract or "").strip().lower()

    match = re.fullmatch(r"(matches|differs)\s+([0-9])", side)
    digit_contract = (match.group(1), int(match.group(2))) if match else None

    if side not in ("even", "odd") and digit_contract is None:
        if win_rate is None:
            raise ValueError("win_rate is required for this contract")
        return roll_outcome(win_rate), None

    market = Market.objects.filter(name=market_name).first()
    if market is None:
        market = Market.objects.filter(pk=market_name).first()

    if market is None:
        raise ValueError(f"Cannot resolve market for contract: {market_name}")

    tick_time = at.timestamp() if hasattr(at, "timestamp") else at
    digit = int(snapshot(market.id, market.base, at=tick_time)["lastDigit"])

    if digit_contract is not None:
        kind, target = digit_contract
        won = digit == target if kind == "matches" else digit != target
        return ("won" if won else "lost"), digit

    if digit < 1 or digit > 9:
        return "lost", digit

    won = (digit % 2 == 0) if side == "even" else (digit % 2 == 1)
    return ("won" if won else "lost"), digit
