import os

os.environ["WRENCHLY_DATABASE_URL"] = os.environ.get(
    "WRENCHLY_TEST_DATABASE_URL", "postgresql+pg8000://wrenchly:wrenchly_dev_only@127.0.0.1:5433/wrenchly_test")
os.environ["WRENCHLY_STT_PROVIDER"] = "mock"
os.environ["WRENCHLY_EXTRACTOR"] = "rules"
os.environ["WRENCHLY_VOICE_DEV_TRANSCRIPTS"] = "true"
os.environ["WRENCHLY_STORAGE_DIR"] = os.path.join(os.path.dirname(__file__), "..", "var", "test-storage")

import itertools  # noqa: E402

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.core import db as dbmod  # noqa: E402
from app.main import app  # noqa: E402

KEEP = {"vehicle_models", "alembic_version"}


@pytest.fixture(scope="session", autouse=True)
def _migrate():
    cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(os.path.dirname(__file__), "..", "migrations"))
    cfg.set_main_option("sqlalchemy.url", os.environ["WRENCHLY_DATABASE_URL"])
    command.upgrade(cfg, "head")
    dbmod.reset_engine(os.environ["WRENCHLY_DATABASE_URL"])
    yield


@pytest.fixture(autouse=True)
def _clean():
    eng = dbmod.get_engine()
    with eng.begin() as c:
        tables = [r[0] for r in c.execute(text("SELECT tablename FROM pg_tables WHERE schemaname='public'"))]
        tables = [t for t in tables if t not in KEEP]
        c.execute(text("TRUNCATE " + ", ".join(f'"{t}"' for t in tables) + " RESTART IDENTITY CASCADE"))
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


_phones = itertools.count(9000000001)


def new_phone() -> str:
    return str(next(_phones))


class Api:
    def __init__(self, client: TestClient, token: str):
        self.c, self.token = client, token

    def _h(self):
        return {"Authorization": f"Bearer {self.token}"}

    def get(self, path, **kw):
        return self.c.get("/v1" + path, headers=self._h(), **kw)

    def post(self, path, json=None, **kw):
        return self.c.post("/v1" + path, json=json if json is not None else {}, headers=self._h(), **kw)

    def patch(self, path, json, **kw):
        return self.c.patch("/v1" + path, json=json, headers={**self._h(), **kw.pop("headers", {})}, **kw)

    def delete(self, path):
        return self.c.delete("/v1" + path, headers=self._h())


def register(client, name="Ravi", password="secret-pass-1") -> tuple[dict, str]:
    phone = new_phone()
    r = client.post("/v1/auth/register", json={"phone": phone, "name": name, "password": password})
    assert r.status_code == 201, r.text
    return r.json(), phone


def make_owner(client, garage_name="Sri Sai Bike Works", gstin=None, seed=False) -> Api:
    tokens, _ = register(client)
    api = Api(client, tokens["access_token"])
    body = {"name": garage_name, "city": "Visakhapatnam"}
    if gstin:
        body["gstin"] = gstin
    if seed:
        body["seed_parts_template"] = "2w_basic"
    r = api.post("/garages", body)
    assert r.status_code == 201, r.text
    api.token = r.json()["access_token"]
    return api


@pytest.fixture
def owner(client) -> Api:
    return make_owner(client)
