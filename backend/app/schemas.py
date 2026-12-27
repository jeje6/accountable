"""Modèles des requêtes et des réponses, avec leurs messages en français."""

import re
from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field, PlainSerializer
from pydantic_core import PydanticCustomError

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

MAX_VALUE = Decimal("999999999.99")
EMAIL = re.compile(r"[^@\s]+@[^@\s.]+(\.[^@\s.]+)+")

REQUIRED = {
    "name": "Le nom est obligatoire",
    "last_name": "Le nom est obligatoire",
    "organization_id": "L’organisation est obligatoire",
    "value": "La valeur est obligatoire",
    "close_date": "La date de clôture est obligatoire",
    "stage": "L’étape est obligatoire",
    "index": "La position est obligatoire",
    "description": "La description est obligatoire",
    "type": "Le type est obligatoire",
    "done": "L’état de la relance est obligatoire",
}
INVALID = {
    "value": "La valeur doit être un montant positif, avec deux décimales au plus",
    "probability": "La probabilité doit être un nombre entier entre 0 et 100",
    "close_date": "La date de clôture n’est pas valide",
    "follow_up_date": "La date de relance n’est pas valide",
    "occurred_at": "La date de l’activité n’est pas valide",
    "stage": "Cette étape n’existe pas",
    "status": "Ce statut n’existe pas",
    "type": "Ce type d’activité n’existe pas",
    "index": "La position n’est pas valide",
}


def french_fields(errors: Sequence[Mapping[str, Any]]) -> dict[str, str]:
    """Traduit les erreurs de Pydantic : un message français par champ."""
    fields: dict[str, str] = {}
    for error in errors:
        names = [part for part in error["loc"] if isinstance(part, str)]
        if len(names) < 2:  # corps absent ou illisible : aucun champ à montrer
            continue
        name = names[1]
        missing = error["type"] in ("missing", "blank") or error.get("input", "") is None
        if missing:
            message = REQUIRED.get(name, "Ce champ est obligatoire")
        elif error["type"] == "french":
            message = error["msg"]
        elif error["type"] == "string_too_long":
            message = f"{error['ctx']['max_length']} caractères au plus"
        else:
            message = INVALID.get(name, "Cette valeur n’est pas valide")
        fields.setdefault(name, message)
    return fields


def _strip(value):
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value):
    return (_strip(value) or None) if isinstance(value, str) else value


def _not_blank(value: str) -> str:
    if not value:
        raise PydanticCustomError("blank", "obligatoire")
    return value


def _email(value: str | None) -> str | None:
    if value is not None and not EMAIL.fullmatch(value):
        raise PydanticCustomError("french", "L’adresse e-mail n’est pas valide")
    return value


def _utc(value: datetime) -> datetime:
    """Une heure sans fuseau est lue comme UTC."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


Required = Annotated[
    str, Field(max_length=200), BeforeValidator(_strip), AfterValidator(_not_blank)
]
LongRequired = Annotated[
    str, Field(max_length=5000), BeforeValidator(_strip), AfterValidator(_not_blank)
]
Optional = Annotated[Annotated[str, Field(max_length=200)] | None, BeforeValidator(_blank_to_none)]
LongOptional = Annotated[
    Annotated[str, Field(max_length=5000)] | None, BeforeValidator(_blank_to_none)
]
Email = Annotated[
    Annotated[str, Field(max_length=200)] | None,
    BeforeValidator(_blank_to_none),
    AfterValidator(_email),
]
Timestamp = Annotated[
    datetime,
    PlainSerializer(lambda v: v.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"), return_type=str),
]


# Requêtes


class OrganizationIn(BaseModel):
    name: Required
    website: Optional = None
    industry: Optional = None
    notes: LongOptional = None


class ContactIn(BaseModel):
    first_name: Optional = None
    last_name: Required
    email: Email = None
    phone: Optional = None
    job_title: Optional = None
    organization_id: int | None = None
    status: Status = "lead"


class DealIn(BaseModel):
    name: Required
    organization_id: int
    contact_id: int | None = None
    stage: Stage = "new"
    value: Annotated[Decimal, Field(ge=0, le=MAX_VALUE, decimal_places=2)]
    # Absente ou nulle : la probabilité habituelle si l'étape change, sinon inchangée.
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    close_date: date

    @property
    def value_cents(self) -> int:
        return int(self.value * 100)


class MoveIn(BaseModel):
    stage: Stage
    index: Annotated[int, Field(ge=0)]


class ActivityUpdate(BaseModel):
    type: ActivityType
    description: LongRequired
    # Absente : maintenant à la création, inchangée à la modification.
    occurred_at: Annotated[datetime, AfterValidator(_utc)] | None = None
    follow_up_date: date | None = None


class ActivityIn(ActivityUpdate):
    contact_id: int | None = None
    deal_id: int | None = None


class FollowUpIn(BaseModel):
    done: bool


# Réponses


class Link(BaseModel):
    id: int
    name: str


class DeleteImpact(BaseModel):
    contacts: int = 0
    deals: int = 0
    activities: int = 0
    unlinked_deals: int = 0


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: float
    created_at: Timestamp
    updated_at: Timestamp


class ContactOut(BaseModel):
    id: int
    name: str
    first_name: str | None
    last_name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization: Link | None
    created_at: Timestamp
    updated_at: Timestamp


class DealOut(BaseModel):
    id: int
    name: str
    organization: Link
    contact: Link | None
    stage: Stage
    value: float
    probability: int
    expected_revenue: float
    close_date: date
    is_late: bool
    position: int
    created_at: Timestamp
    updated_at: Timestamp


class ActivityOut(BaseModel):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    description: str
    contact: Link | None
    deal: Link | None
    from_stage: Stage | None
    to_stage: Stage | None
    occurred_at: Timestamp
    follow_up_date: date | None
    follow_up_done: bool
    follow_up_status: Literal["overdue", "today", "upcoming", "done"] | None
    created_at: Timestamp
    updated_at: Timestamp


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    deals: list[DealOut]
    timeline: list[ActivityOut]


class DealDetail(DealOut):
    timeline: list[ActivityOut]


class CountValue(BaseModel):
    count: int
    value: float


class Totals(CountValue):
    expected_revenue: float


class PipelineColumn(Totals):
    stage: Stage
    deals: list[DealOut]


class PipelineOut(BaseModel):
    stages: list[PipelineColumn]
    open: Totals


class MonthPoint(CountValue):
    month: str


class FunnelStep(CountValue):
    stage: Stage


class StageValue(BaseModel):
    stage: Stage
    value: float
    expected_revenue: float


class FollowUpGroups(BaseModel):
    overdue: list[ActivityOut]
    today: list[ActivityOut]
    week: list[ActivityOut]
    later: list[ActivityOut]


class DashboardOut(BaseModel):
    today: date
    open: Totals
    won_this_month: CountValue
    late_deals: CountValue
    overdue_follow_ups: int
    months: list[MonthPoint]
    funnel: list[FunnelStep]
    by_stage: list[StageValue]
    follow_ups: FollowUpGroups
    recent_activity: list[ActivityOut]
