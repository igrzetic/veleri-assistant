import sqlite3
from contextlib import closing
from datetime import datetime, timedelta, timezone
from math import isfinite
from pathlib import Path
from time import monotonic

import requests

DATABASE = Path(__file__).with_name("usage.sqlite3")
DAILY_LIMIT = 10_000


def daily_usage(account: str, usage=None, *, exhausted=False):
    now = datetime.now(timezone.utc)
    day = now.date()
    with closing(sqlite3.connect(DATABASE)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS daily (
            account TEXT, day TEXT, tokens INTEGER, neurons REAL,
            exhausted INTEGER, incomplete INTEGER, PRIMARY KEY(account, day)
        )""")
        if usage is not None or exhausted:
            values = usage if isinstance(usage, dict) else {}
            tokens = values.get("total_tokens")
            neurons = values.get("neurons")
            if type(tokens) is not int or tokens < 0:
                tokens = None
            if (
                not isinstance(neurons, (int, float))
                or isinstance(neurons, bool)
                or not isfinite(neurons)
                or neurons < 0
            ):
                neurons = None
            incomplete = not exhausted and (tokens is None or neurons is None)
            db.execute("""
                INSERT INTO daily VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(account, day) DO UPDATE SET
                    tokens = tokens + excluded.tokens,
                    neurons = neurons + excluded.neurons,
                    exhausted = max(exhausted, excluded.exhausted),
                    incomplete = max(incomplete, excluded.incomplete)
            """, (account, day.isoformat(), tokens or 0, neurons or 0, exhausted, incomplete))
        row = db.execute("""
            SELECT tokens, neurons, exhausted, incomplete FROM daily
            WHERE account = ? AND day = ?
        """, (account, day.isoformat())).fetchone()
    tokens, neurons, exhausted, incomplete = row or (0, 0, False, False)
    reset = datetime.combine(day + timedelta(days=1), datetime.min.time(), timezone.utc)
    return {
        "tokens": tokens, "neurons": neurons, "limit": DAILY_LIMIT,
        "exhausted": bool(exhausted or neurons >= DAILY_LIMIT),
        "incomplete": bool(incomplete), "reset_at": reset.isoformat(),
    }


def cloudflare_usage(account, token, day):
    query = """
    query DailyUsage($account: String!, $day: Date!) {
      viewer {
        accounts(filter: {accountTag: $account}) {
          aiInferenceAdaptiveGroups(limit: 1, filter: {date_geq: $day, date_leq: $day}) {
            sum { totalNeurons totalInputTokens totalOutputTokens }
          }
        }
      }
    }
    """
    response = requests.post(
        "https://api.cloudflare.com/client/v4/graphql",
        headers={"Authorization": f"Bearer {token}"},
        json={"query": query, "variables": {"account": account, "day": day}},
        timeout=8,
    )
    response.raise_for_status()
    payload = response.json()
    if payload.get("errors"):
        raise ValueError(payload["errors"][0]["message"])
    groups = payload["data"]["viewer"]["accounts"][0]["aiInferenceAdaptiveGroups"]
    if groups == []:
        return 0, 0
    totals = groups[0]["sum"]
    return totals["totalInputTokens"] + totals["totalOutputTokens"], totals["totalNeurons"]


_retry_after = {}


def account_usage(account, token):
    local = daily_usage(account)
    local["source"] = "local"
    if local["exhausted"] or monotonic() < _retry_after.get(account, 0):
        return local
    day = (datetime.fromisoformat(local["reset_at"]) - timedelta(days=1)).date()
    try:
        tokens, neurons = cloudflare_usage(account, token, day.isoformat())
        if not (0 <= tokens < float("inf") and 0 <= neurons < float("inf")):
            raise ValueError("Invalid analytics totals")
    except (requests.RequestException, ValueError, KeyError, TypeError, IndexError, AttributeError):
        _retry_after[account] = monotonic() + 60
        return local
    if neurons >= DAILY_LIMIT and datetime.now(timezone.utc).date() == day:
        daily_usage(account, exhausted=True)
    # Analytics can lag behind a completed request. Never add overlapping totals.
    if neurons < local["neurons"]:
        return {**local, "source": "pending", "incomplete": True}
    return {
        **local, "account_tokens": tokens, "neurons": neurons, "source": "cloudflare",
        "exhausted": local["exhausted"] or neurons >= DAILY_LIMIT, "incomplete": local["incomplete"],
    }
