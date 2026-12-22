from fastapi import APIRouter

from .. import rules, services
from ..db import read
from ..schemas import DashboardOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardOut)
def get():
    with read() as conn:
        return services.dashboard(conn, rules.local_today())
