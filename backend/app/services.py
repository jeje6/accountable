"""Lectures et écritures partagées par les routeurs.

Chaque fonction d'écriture reçoit la connexion d'une transaction ouverte
(`db.write()`) : tout est enregistré, ou rien ne l'est.
"""

import unicodedata
from collections.abc import Iterable
from datetime import date

from sqlalchemy import Connection, and_, delete, func, insert, or_, select, update

from . import rules
from .db import activities, contacts, deals, organizations
from .schemas import ActivityIn, ActivityUpdate, ContactIn, DealIn, OrganizationIn


class AppError(Exception):
    """Erreur prévue, montrée telle quelle à l'utilisateur."""

    def __init__(self, status: int, message: str, fields: dict[str, str] | None = None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}


def _invalid(field: str, message: str) -> AppError:
    return AppError(422, "Vérifiez les champs signalés", {field: message})


def _get(conn: Connection, table, record_id: int, missing: str):
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise AppError(404, missing)
    return row


def _organization(conn, record_id):
    return _get(conn, organizations, record_id, "Cette organisation n’existe pas ou plus")


def _contact(conn, record_id):
    return _get(conn, contacts, record_id, "Ce contact n’existe pas ou plus")


def _deal(conn, record_id):
    return _get(conn, deals, record_id, "Cette affaire n’existe pas ou plus")


def _activity(conn, record_id):
    return _get(conn, activities, record_id, "Cette activité n’existe pas ou plus")


def _create(conn, table, values: dict) -> int:
    now = rules.utc_now()
    result = conn.execute(insert(table).values(**values, created_at=now, updated_at=now))
    return result.inserted_primary_key[0]


def _update(conn, table, record_id: int, values: dict) -> None:
    conn.execute(
        update(table).where(table.c.id == record_id).values(**values, updated_at=rules.utc_now())
    )


def _count(conn, table, condition) -> int:
    return conn.execute(select(func.count()).select_from(table).where(condition)).scalar_one()


# Lecture


def _full_name(first_name: str | None, last_name: str) -> str:
    return f"{first_name} {last_name}" if first_name else last_name


def _contact_link(row) -> dict | None:
    if row["contact_id"] is None:
        return None
    return {
        "id": row["contact_id"],
        "name": _full_name(row["contact_first_name"], row["contact_last_name"]),
    }


CONTACT_NAME = (
    contacts.c.first_name.label("contact_first_name"),
    contacts.c.last_name.label("contact_last_name"),
)


def list_organizations(conn: Connection, *where) -> list[dict]:
    contact_counts = {
        org_id: count
        for org_id, count in conn.execute(
            select(contacts.c.organization_id, func.count()).group_by(contacts.c.organization_id)
        )
    }
    open_deals = {
        org_id: (count, cents)
        for org_id, count, cents in conn.execute(
            select(deals.c.organization_id, func.count(), func.sum(deals.c.value_cents))
            .where(deals.c.stage.in_(rules.OPEN_STAGES))
            .group_by(deals.c.organization_id)
        )
    }
    rows = conn.execute(select(organizations).where(*where).order_by(organizations.c.id))
    result = []
    for row in rows.mappings():
        count, cents = open_deals.get(row["id"], (0, 0))
        result.append(
            {
                **row,
                "contact_count": contact_counts.get(row["id"], 0),
                "open_deal_count": count,
                "open_value": rules.dollars(cents),
            }
        )
    return result


def list_contacts(conn: Connection, *where) -> list[dict]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .select_from(contacts.outerjoin(organizations))
        .where(*where)
        .order_by(contacts.c.id)
    )
    return [
        {
            **row,
            "name": _full_name(row["first_name"], row["last_name"]),
            "organization": (
                {"id": row["organization_id"], "name": row["organization_name"]}
                if row["organization_id"] is not None
                else None
            ),
        }
        for row in conn.execute(query).mappings()
    ]


def list_deals(conn: Connection, today: date, *where) -> list[dict]:
    query = (
        select(deals, organizations.c.name.label("organization_name"), *CONTACT_NAME)
        .select_from(
            deals.join(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.contact_id == contacts.c.id
            )
        )
        .where(*where)
        .order_by(deals.c.close_date, deals.c.id)
    )
    return [
        {
            **row,
            "organization": {"id": row["organization_id"], "name": row["organization_name"]},
            "contact": _contact_link(row),
            "value": rules.dollars(row["value_cents"]),
            "expected_revenue": rules.dollars(rules.expected_revenue([row])),
            "is_late": rules.is_late(row, today),
        }
        for row in conn.execute(query).mappings()
    ]


def list_activities(conn: Connection, today: date, *where, limit: int | None = None) -> list[dict]:
    """Les activités, de la plus récente à la plus ancienne."""
    query = (
        select(activities, deals.c.name.label("deal_name"), *CONTACT_NAME)
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .where(*where)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    return [
        {
            **row,
            "contact": _contact_link(row),
            "deal": (
                {"id": row["deal_id"], "name": row["deal_name"]}
                if row["deal_id"] is not None
                else None
            ),
            "follow_up_status": rules.follow_up_status(
                row["follow_up_date"], row["follow_up_done"], today
            ),
        }
        for row in conn.execute(query).mappings()
    ]


def get_organization(conn: Connection, organization_id: int, today: date) -> dict:
    _organization(conn, organization_id)
    return {
        **list_organizations(conn, organizations.c.id == organization_id)[0],
        "contacts": list_contacts(conn, contacts.c.organization_id == organization_id),
        "deals": list_deals(conn, today, deals.c.organization_id == organization_id),
    }


def get_contact(conn: Connection, contact_id: int, today: date) -> dict:
    _contact(conn, contact_id)
    return {
        **list_contacts(conn, contacts.c.id == contact_id)[0],
        "deals": list_deals(conn, today, deals.c.contact_id == contact_id),
        "timeline": list_activities(conn, today, activities.c.contact_id == contact_id),
    }


def get_deal(conn: Connection, deal_id: int, today: date) -> dict:
    _deal(conn, deal_id)
    return {
        **list_deals(conn, today, deals.c.id == deal_id)[0],
        "timeline": list_activities(conn, today, activities.c.deal_id == deal_id),
    }


def get_activity(conn: Connection, activity_id: int, today: date) -> dict:
    _activity(conn, activity_id)
    return list_activities(conn, today, activities.c.id == activity_id)[0]


# Organisations


def _name_key(name: str) -> str:
    # SQLite n'ignore la casse que pour les lettres sans accent : on compare ici.
    return unicodedata.normalize("NFC", name).casefold()


def _check_unique_name(conn, name: str, ignored_id: int | None = None) -> None:
    for other_id, other in conn.execute(select(organizations.c.id, organizations.c.name)):
        if other_id != ignored_id and _name_key(other) == _name_key(name):
            raise _invalid("name", "Une organisation porte déjà ce nom")


def create_organization(conn: Connection, data: OrganizationIn) -> int:
    _check_unique_name(conn, data.name)
    return _create(conn, organizations, data.model_dump())


def update_organization(conn: Connection, organization_id: int, data: OrganizationIn) -> None:
    _organization(conn, organization_id)
    _check_unique_name(conn, data.name, organization_id)
    _update(conn, organizations, organization_id, data.model_dump())


def _organization_scope(organization_id: int):
    """Conditions partagées par le décompte et par la suppression (R-DEL-1)."""
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return {
        "contacts": contacts.c.organization_id == organization_id,
        "deals": deals.c.organization_id == organization_id,
        "activities": or_(
            activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals)
        ),
        "unlinked_deals": and_(
            deals.c.contact_id.in_(its_contacts), deals.c.organization_id != organization_id
        ),
    }


def organization_impact(conn: Connection, organization_id: int) -> dict:
    _organization(conn, organization_id)
    scope = _organization_scope(organization_id)
    return {
        "contacts": _count(conn, contacts, scope["contacts"]),
        "deals": _count(conn, deals, scope["deals"]),
        "activities": _count(conn, activities, scope["activities"]),
        "unlinked_deals": _count(conn, deals, scope["unlinked_deals"]),
    }


def delete_organization(conn: Connection, organization_id: int) -> None:
    _organization(conn, organization_id)
    scope = _organization_scope(organization_id)
    conn.execute(delete(activities).where(scope["activities"]))
    # Les clés étrangères emportent les contacts et les affaires, et détachent les autres affaires.
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    for stage in rules.STAGES:
        _renumber(conn, _column(conn, stage))


# Contacts


def _check_organization_exists(conn, organization_id: int | None) -> None:
    if organization_id is None:
        return
    if not _count(conn, organizations, organizations.c.id == organization_id):
        raise _invalid("organization_id", "Cette organisation n’existe pas ou plus")


def create_contact(conn: Connection, data: ContactIn) -> int:
    _check_organization_exists(conn, data.organization_id)
    return _create(conn, contacts, data.model_dump())


def update_contact(conn: Connection, contact_id: int, data: ContactIn) -> None:
    _contact(conn, contact_id)
    _check_organization_exists(conn, data.organization_id)
    _update(conn, contacts, contact_id, data.model_dump())


def _only_contact(contact_id: int):
    return and_(activities.c.contact_id == contact_id, activities.c.deal_id.is_(None))


def contact_impact(conn: Connection, contact_id: int) -> dict:
    _contact(conn, contact_id)
    return {
        "activities": _count(conn, activities, _only_contact(contact_id)),
        "unlinked_deals": _count(conn, deals, deals.c.contact_id == contact_id),
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    _contact(conn, contact_id)
    conn.execute(delete(activities).where(_only_contact(contact_id)))
    conn.execute(
        update(activities).where(activities.c.contact_id == contact_id).values(contact_id=None)
    )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


# Affaires


def _column(conn, stage: str) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return list(conn.execute(query).scalars())


def _renumber(conn, deal_ids: Iterable[int]) -> None:
    for position, deal_id in enumerate(deal_ids):
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id, deals.c.position != position)
            .values(position=position)
        )


def _place(conn, deal_id: int, stage: str, index: int, probability: int | None = None) -> None:
    """Seul chemin pour changer l'étape ou la place d'une affaire.

    `index` se compte une fois la carte retirée de son ancienne place.
    """
    deal = _deal(conn, deal_id)
    old_stage = deal["stage"]
    if stage != old_stage:
        if probability is None:
            probability = rules.USUAL_PROBABILITY[stage]
        _update(conn, deals, deal_id, {"stage": stage, "probability": probability})
        _create(
            conn,
            activities,
            {
                "type": "stage_change",
                "deal_id": deal_id,
                "contact_id": deal["contact_id"],
                "description": rules.stage_change_text(old_stage, stage),
                "from_stage": old_stage,
                "to_stage": stage,
                "occurred_at": rules.utc_now(),
                "follow_up_done": False,
            },
        )
        _renumber(conn, _column(conn, old_stage))
    column = [other for other in _column(conn, stage) if other != deal_id]
    column.insert(index, deal_id)
    _renumber(conn, column)


def _check_deal_links(conn, data: DealIn, current=None) -> None:
    _check_organization_exists(conn, data.organization_id)
    if data.contact_id is None:
        return
    if current is not None and (current["contact_id"], current["organization_id"]) == (
        data.contact_id,
        data.organization_id,
    ):
        return  # Un contact parti ailleurs reste le contact principal de l'affaire.
    works_there = and_(
        contacts.c.id == data.contact_id, contacts.c.organization_id == data.organization_id
    )
    if not _count(conn, contacts, works_there):
        raise _invalid("contact_id", "Ce contact ne travaille pas dans cette organisation")


def _deal_values(data: DealIn) -> dict:
    return {
        "name": data.name,
        "organization_id": data.organization_id,
        "contact_id": data.contact_id,
        "value_cents": data.value_cents,
        "close_date": data.close_date,
    }


def create_deal(conn: Connection, data: DealIn) -> int:
    _check_deal_links(conn, data)
    probability = data.probability
    if probability is None:
        probability = rules.USUAL_PROBABILITY[data.stage]
    values = {**_deal_values(data), "stage": data.stage, "probability": probability}
    column = _column(conn, data.stage)
    deal_id = _create(conn, deals, {**values, "position": 0})
    _renumber(conn, [deal_id, *column])
    return deal_id


def update_deal(conn: Connection, deal_id: int, data: DealIn) -> None:
    current = _deal(conn, deal_id)
    _check_deal_links(conn, data, current)
    values = _deal_values(data)
    if data.probability is not None:
        values["probability"] = data.probability
    _update(conn, deals, deal_id, values)
    if data.stage != current["stage"]:
        _place(conn, deal_id, data.stage, 0, data.probability)


def move_deal(conn: Connection, deal_id: int, stage: str, index: int) -> None:
    _place(conn, deal_id, stage, index)


def deal_impact(conn: Connection, deal_id: int) -> dict:
    _deal(conn, deal_id)
    return {"activities": _count(conn, activities, activities.c.deal_id == deal_id)}


def delete_deal(conn: Connection, deal_id: int) -> None:
    deal = _deal(conn, deal_id)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _renumber(conn, _column(conn, deal["stage"]))


# Activités


def create_activity(conn: Connection, data: ActivityIn) -> int:
    if data.contact_id is None and data.deal_id is None:
        raise AppError(422, "Une activité doit être liée à un contact ou à une affaire")
    values = data.model_dump()
    if data.contact_id is not None:
        if not _count(conn, contacts, contacts.c.id == data.contact_id):
            raise _invalid("contact_id", "Ce contact n’existe pas ou plus")
    if data.deal_id is not None:
        deal = conn.execute(select(deals).where(deals.c.id == data.deal_id)).mappings().first()
        if deal is None:
            raise _invalid("deal_id", "Cette affaire n’existe pas ou plus")
        if data.contact_id is None:
            values["contact_id"] = deal["contact_id"]
        elif deal["contact_id"] != data.contact_id:
            raise _invalid("deal_id", "Cette affaire n’a pas ce contact comme contact principal")
    values["occurred_at"] = data.occurred_at or rules.utc_now()
    return _create(conn, activities, {**values, "follow_up_done": False})


def _editable_activity(conn, activity_id: int):
    activity = _activity(conn, activity_id)
    if activity["type"] == "stage_change":
        raise AppError(409, "Un changement d’étape ne peut être ni modifié ni supprimé")
    return activity


def update_activity(conn: Connection, activity_id: int, data: ActivityUpdate) -> None:
    current = _editable_activity(conn, activity_id)
    values = data.model_dump()
    values["occurred_at"] = data.occurred_at or current["occurred_at"]
    if data.follow_up_date != current["follow_up_date"]:
        values["follow_up_done"] = False  # Une nouvelle date est une nouvelle relance.
    _update(conn, activities, activity_id, values)


def set_follow_up(conn: Connection, activity_id: int, done: bool) -> None:
    activity = _editable_activity(conn, activity_id)
    if activity["follow_up_date"] is None:
        raise AppError(409, "Cette activité n’a pas de relance")
    _update(conn, activities, activity_id, {"follow_up_done": done})


def delete_activity(conn: Connection, activity_id: int) -> None:
    _editable_activity(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


# Pipeline et tableau de bord


def pipeline(conn: Connection, today: date) -> dict:
    everything = sorted(list_deals(conn, today), key=lambda d: d["position"])
    columns = []
    for stage in rules.STAGES:
        column = [d for d in everything if d["stage"] == stage]
        columns.append({"stage": stage, **rules.totals(column), "deals": column})
    return {"stages": columns, "open": rules.totals(rules.open_deals(everything))}


def dashboard(conn: Connection, today: date) -> dict:
    everything = [dict(row) for row in conn.execute(select(deals)).mappings()]
    months = rules.won_by_month(everything, today)
    groups = {"overdue": [], "today": [], "week": [], "later": []}
    due = list_activities(
        conn,
        today,
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
    )
    for activity in sorted(due, key=lambda a: (a["follow_up_date"], a["id"])):
        groups[rules.follow_up_group(activity["follow_up_date"], today)].append(activity)
    by_stage = []
    for stage in rules.OPEN_STAGES:
        stage_totals = rules.totals(d for d in everything if d["stage"] == stage)
        by_stage.append({"stage": stage, **stage_totals})
    return {
        "today": today,
        "open": rules.totals(rules.open_deals(everything)),
        "won_this_month": {"count": months[-1]["count"], "value": months[-1]["value"]},
        "late_deals": rules.count_and_value(d for d in everything if rules.is_late(d, today)),
        "overdue_follow_ups": len(groups["overdue"]),
        "months": months,
        "funnel": rules.funnel(everything),
        "by_stage": by_stage,
        "follow_ups": groups,
        "recent_activity": list_activities(conn, today, limit=10),
    }
