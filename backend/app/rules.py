"""Règles métier. Fonctions pures : « today » est toujours reçu en argument.

Une affaire est un dictionnaire (ou une ligne SQL) avec au moins
stage, value_cents, probability et close_date.
"""

from collections.abc import Iterable, Mapping
from datetime import UTC, date, datetime, timedelta

OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
STAGES = (*OPEN_STAGES, "won", "lost")
FUNNEL_STAGES = (*OPEN_STAGES, "won")

USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

STAGE_LABELS = {
    "new": "Nouveau",
    "qualified": "Qualifié",
    "proposal": "Proposition",
    "negotiation": "Négociation",
    "won": "Gagné",
    "lost": "Perdu",
}

Deal = Mapping


def local_today() -> date:
    """La date de l'ordinateur, seule source de « aujourd'hui »."""
    return date.today()


def utc_now() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Passé de {STAGE_LABELS[from_stage]} à {STAGE_LABELS[to_stage]}"


def is_late(deal: Deal, today: date) -> bool:
    return deal["stage"] in OPEN_STAGES and deal["close_date"] < today


def dollars(cents: int) -> float:
    return cents / 100


def _round_percent(cents_percent: int) -> int:
    """Centimes × pour cent → centimes, demi arrondi vers le haut."""
    return (cents_percent + 50) // 100


def expected_revenue(deals: Iterable[Deal]) -> int:
    """Revenu attendu en centimes, arrondi une seule fois, à la fin."""
    return _round_percent(sum(d["value_cents"] * d["probability"] for d in deals))


def totals(deals: Iterable[Deal]) -> dict:
    deals = list(deals)
    return {
        "count": len(deals),
        "value": dollars(sum(d["value_cents"] for d in deals)),
        "expected_revenue": dollars(expected_revenue(deals)),
    }


def count_and_value(deals: Iterable[Deal]) -> dict:
    result = totals(deals)
    return {"count": result["count"], "value": result["value"]}


def open_deals(deals: Iterable[Deal]) -> list[Deal]:
    return [d for d in deals if d["stage"] in OPEN_STAGES]


def funnel(deals: Iterable[Deal]) -> list[dict]:
    """Affaires arrivées à chaque étape ou plus loin ; les affaires perdues sont exclues."""
    deals = list(deals)
    return [
        {
            "stage": stage,
            **count_and_value(d for d in deals if d["stage"] in FUNNEL_STAGES[index:]),
        }
        for index, stage in enumerate(FUNNEL_STAGES)
    ]


def last_months(today: date, count: int = 12) -> list[str]:
    """Les derniers mois « AAAA-MM », du plus ancien au mois courant compris."""
    current = today.year * 12 + today.month - 1
    return [
        f"{number // 12:04d}-{number % 12 + 1:02d}"
        for number in range(current - count + 1, current + 1)
    ]


def won_by_month(deals: Iterable[Deal], today: date) -> list[dict]:
    won = [d for d in deals if d["stage"] == "won"]
    return [
        {
            "month": month,
            **count_and_value(d for d in won if d["close_date"].isoformat()[:7] == month),
        }
        for month in last_months(today)
    ]


def follow_up_status(follow_up_date: date | None, done: bool, today: date) -> str | None:
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    return "today" if follow_up_date == today else "upcoming"


def follow_up_group(follow_up_date: date, today: date) -> str:
    """Groupe du tableau de bord ; « week » va de demain à dans sept jours, compris."""
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    return "week" if follow_up_date <= today + timedelta(days=7) else "later"
