"""Guard: the DB session must commit BEFORE the response is sent.

With FastAPI's default ("request") scope, yield-dependency teardown - where get_db commits -
runs after the response. A fast client then used the new token from POST /garages before
the token_version bump was committed and got 401 (seen live during the onboarding bug fix).
The TestClient can't observe that race, so this test pins the configuration instead.
"""

from app.core.db import get_db
from app.main import app


def _routes(container):
    for r in getattr(container, "routes", []):
        inner = getattr(r, "original_router", None)
        if inner is not None:
            yield from _routes(inner)
        elif hasattr(r, "dependant"):
            yield r


def _db_deps(dependant):
    for d in dependant.dependencies:
        if d.call is get_db:
            yield d
        yield from _db_deps(d)


def test_every_db_session_is_function_scoped():
    checked = 0
    for route in _routes(app):
        for dep in _db_deps(route.dependant):
            assert dep.scope == "function", f"{route.path}: get_db must use scope='function'"
            checked += 1
    assert checked > 40  # all API routes were actually inspected
