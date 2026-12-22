from fastapi import APIRouter

from .. import rules, services
from ..db import read, write
from ..schemas import DealDetail, DealIn, DealOut, DeleteImpact, MoveIn, PipelineOut

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=list[DealOut])
def list_all():
    with read() as conn:
        return services.list_deals(conn, rules.local_today())


@router.post("", response_model=DealDetail, status_code=201)
def create(data: DealIn):
    with write() as conn:
        deal_id = services.create_deal(conn, data)
        return services.get_deal(conn, deal_id, rules.local_today())


@router.get("/{deal_id}", response_model=DealDetail)
def get(deal_id: int):
    with read() as conn:
        return services.get_deal(conn, deal_id, rules.local_today())


@router.put("/{deal_id}", response_model=DealDetail)
def update(deal_id: int, data: DealIn):
    with write() as conn:
        services.update_deal(conn, deal_id, data)
        return services.get_deal(conn, deal_id, rules.local_today())


@router.post("/{deal_id}/move", response_model=PipelineOut)
def move(deal_id: int, data: MoveIn):
    with write() as conn:
        services.move_deal(conn, deal_id, data.stage, data.index)
        return services.pipeline(conn, rules.local_today())


@router.get("/{deal_id}/delete-impact", response_model=DeleteImpact)
def delete_impact(deal_id: int):
    with read() as conn:
        return services.deal_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete(deal_id: int):
    with write() as conn:
        services.delete_deal(conn, deal_id)
