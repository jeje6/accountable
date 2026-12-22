from fastapi import APIRouter

from .. import rules, services
from ..db import read, write
from ..schemas import DeleteImpact, OrganizationDetail, OrganizationIn, OrganizationOut

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationOut])
def list_all():
    with read() as conn:
        return services.list_organizations(conn)


@router.post("", response_model=OrganizationDetail, status_code=201)
def create(data: OrganizationIn):
    with write() as conn:
        organization_id = services.create_organization(conn, data)
        return services.get_organization(conn, organization_id, rules.local_today())


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get(organization_id: int):
    with read() as conn:
        return services.get_organization(conn, organization_id, rules.local_today())


@router.put("/{organization_id}", response_model=OrganizationDetail)
def update(organization_id: int, data: OrganizationIn):
    with write() as conn:
        services.update_organization(conn, organization_id, data)
        return services.get_organization(conn, organization_id, rules.local_today())


@router.get("/{organization_id}/delete-impact", response_model=DeleteImpact)
def delete_impact(organization_id: int):
    with read() as conn:
        return services.organization_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete(organization_id: int):
    with write() as conn:
        services.delete_organization(conn, organization_id)
