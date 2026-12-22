from fastapi import APIRouter

from .. import rules, services
from ..db import read
from ..schemas import PipelineOut

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("", response_model=PipelineOut)
def get():
    with read() as conn:
        return services.pipeline(conn, rules.local_today())
