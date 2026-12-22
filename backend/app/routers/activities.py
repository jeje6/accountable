from fastapi import APIRouter

from .. import rules, services
from ..db import read, write
from ..schemas import ActivityIn, ActivityOut, ActivityUpdate, FollowUpIn

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("", response_model=list[ActivityOut])
def list_all():
    with read() as conn:
        return services.list_activities(conn, rules.local_today())


@router.post("", response_model=ActivityOut, status_code=201)
def create(data: ActivityIn):
    with write() as conn:
        activity_id = services.create_activity(conn, data)
        return services.get_activity(conn, activity_id, rules.local_today())


@router.put("/{activity_id}", response_model=ActivityOut)
def update(activity_id: int, data: ActivityUpdate):
    with write() as conn:
        services.update_activity(conn, activity_id, data)
        return services.get_activity(conn, activity_id, rules.local_today())


@router.patch("/{activity_id}/follow-up", response_model=ActivityOut)
def follow_up(activity_id: int, data: FollowUpIn):
    with write() as conn:
        services.set_follow_up(conn, activity_id, data.done)
        return services.get_activity(conn, activity_id, rules.local_today())


@router.delete("/{activity_id}", status_code=204)
def delete(activity_id: int):
    with write() as conn:
        services.delete_activity(conn, activity_id)
