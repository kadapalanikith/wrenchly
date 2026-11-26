"""Consistent RFC 9457 problem+json errors with stable machine codes."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("wrenchly")


class AppError(Exception):
    def __init__(self, status: int, code: str, title: str, detail: str | None = None, errors: list | None = None):
        self.status, self.code, self.title, self.detail, self.errors = status, code, title, detail, errors or []


def not_found(what: str) -> AppError:
    return AppError(404, f"{what}.not_found", f"{what.capitalize()} not found")


def forbidden(detail: str = "You don't have permission to do this.") -> AppError:
    return AppError(403, "auth.forbidden", "Not allowed", detail)


def conflict(code: str, title: str, detail: str | None = None) -> AppError:
    return AppError(409, code, title, detail)


def unprocessable(code: str, title: str, detail: str | None = None) -> AppError:
    return AppError(422, code, title, detail)


def _problem(status: int, code: str, title: str, detail=None, errors=None) -> JSONResponse:
    body = {"type": "about:blank", "title": title, "status": status, "code": code}
    if detail:
        body["detail"] = detail
    if errors:
        body["errors"] = errors
    return JSONResponse(body, status_code=status, media_type="application/problem+json")


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError):
        return _problem(exc.status, exc.code, exc.title, exc.detail, exc.errors)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        errs = [
            {"field": ".".join(str(p) for p in e["loc"] if p not in ("body", "query", "path")), "message": e["msg"]}
            for e in exc.errors()
        ]
        return _problem(422, "validation.failed", "Some fields need fixing", errors=errs)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, exc: StarletteHTTPException):
        return _problem(exc.status_code, f"http.{exc.status_code}", str(exc.detail))

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        # Never leak internals or PII to clients; log path + type only.
        log.exception("unhandled error on %s %s", request.method, request.url.path)
        return _problem(500, "server.error", "Something went wrong on our side. Please try again.")
