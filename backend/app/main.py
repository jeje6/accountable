"""Application FastAPI : /api, erreurs en français, données d'exemple au premier démarrage."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from . import seed
from .routers import activities, contacts, dashboard, deals, organizations, pipeline
from .schemas import french_fields
from .services import AppError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    seed.prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (organizations, contacts, deals, activities, pipeline, dashboard):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def _error(status: int, message: str, fields: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse({"message": message, "fields": fields or {}}, status_code=status)


@app.exception_handler(AppError)
async def app_error(_request: Request, error: AppError):
    return _error(error.status, error.message, error.fields)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, error: RequestValidationError):
    details = error.errors()
    if any(detail["loc"][0] == "path" for detail in details):
        return _error(404, "Cette adresse n’existe pas")
    fields = french_fields(details)
    return _error(422, "Vérifiez les champs signalés" if fields else "Demande illisible", fields)


@app.exception_handler(HTTPException)
async def http_error(_request: Request, error: HTTPException):
    messages = {404: "Cette adresse n’existe pas", 405: "Cette action n’est pas possible ici"}
    return _error(error.status_code, messages.get(error.status_code, "La demande a échoué"))


@app.exception_handler(Exception)
async def unexpected_error(_request: Request, _error_raised: Exception):
    # Le détail part dans le journal du serveur, jamais dans la réponse.
    return _error(500, "Une erreur est survenue. Réessayez dans un instant.")
