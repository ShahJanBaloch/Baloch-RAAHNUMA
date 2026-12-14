"""FastAPI application wiring."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import __version__
from app.api import checklist, eligibility, feedback, matching, skills
from app.config import Settings, get_settings
from app.engines.eligibility import utc_now_iso
from app.envelope import error_payload, ok
from app.errors import ServiceError
from app.schemas import HealthEnvelope

logger = logging.getLogger("raahnumah.intelligence")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=__version__,
        description=(
            "Deterministic, explainable eligibility, matching, checklist and skill-gap engines "
            "for Raah-E-Youth Portal. All responses use the {success, message, data} envelope."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
    )
    app.state.settings = settings

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_allowed,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Service-Key"],
    )

    @app.exception_handler(ServiceError)
    async def service_error_handler(_: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=error_payload(exc.code, exc.message, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = []
        for error in exc.errors():
            location = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
            details.append(
                {
                    "field": ".".join(location) or "body",
                    "message": error.get("msg", "Invalid value."),
                }
            )
        message = "Some fields are invalid. Please check the highlighted values."
        return JSONResponse(status_code=422, content=error_payload("VALIDATION_ERROR", message, details))

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = "ROUTE_NOT_FOUND" if exc.status_code == 404 else f"HTTP_{exc.status_code}"
        message = str(exc.detail) if exc.detail else "Request failed."
        return JSONResponse(status_code=exc.status_code, content=error_payload(code, message))

    @app.exception_handler(Exception)
    async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:  # pragma: no cover
        logger.exception("Unhandled intelligence service error", exc_info=exc)
        return JSONResponse(
            status_code=500,
            content=error_payload("INTERNAL_ERROR", "An unexpected error occurred."),
        )

    @app.get("/health", response_model=HealthEnvelope, tags=["health"], summary="Liveness check")
    def health() -> HealthEnvelope:
        return HealthEnvelope(
            message="Service healthy.",
            data={
                "status": "ok",
                "service": "raahnumah-intelligence",
                "version": __version__,
                "environment": settings.environment,
                "backend_configured": settings.backend_configured,
                "time": utc_now_iso(),
            },
        )

    @app.get("/", include_in_schema=False)
    def index() -> dict:
        return ok({"docs": "/docs", "health": "/health", "service": "raahnumah-intelligence"})

    app.include_router(eligibility.router)
    app.include_router(matching.router)
    app.include_router(checklist.router)
    app.include_router(skills.router)
    app.include_router(feedback.router)
    return app


app = create_app()


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    _settings = get_settings()
    uvicorn.run("app.main:app", host=_settings.host, port=_settings.port, reload=False)