from fastapi import APIRouter

from .. import rules, services
from ..db import read, write
from ..schemas import ContactDetail, ContactIn, ContactOut, DeleteImpact

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut])
def list_all():
    with read() as conn:
        return services.list_contacts(conn)


@router.post("", response_model=ContactDetail, status_code=201)
def create(data: ContactIn):
    with write() as conn:
        contact_id = services.create_contact(conn, data)
        return services.get_contact(conn, contact_id, rules.local_today())


@router.get("/{contact_id}", response_model=ContactDetail)
def get(contact_id: int):
    with read() as conn:
        return services.get_contact(conn, contact_id, rules.local_today())


@router.put("/{contact_id}", response_model=ContactDetail)
def update(contact_id: int, data: ContactIn):
    with write() as conn:
        services.update_contact(conn, contact_id, data)
        return services.get_contact(conn, contact_id, rules.local_today())


@router.get("/{contact_id}/delete-impact", response_model=DeleteImpact)
def delete_impact(contact_id: int):
    with read() as conn:
        return services.contact_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete(contact_id: int):
    with write() as conn:
        services.delete_contact(conn, contact_id)
