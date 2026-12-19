import pytest

from config import Settings


@pytest.mark.parametrize("scheme", ["postgresql", "postgres", "postgresql+psycopg"])
def test_postgres_url_uses_psycopg_without_changing_credentials_or_options(scheme):
    address = "user:p%40ss@db.example.com/app?sslmode=require&channel_binding=require"
    settings = Settings(database_url=f"{scheme}://{address}", _env_file=None)
    assert settings.database_url == f"postgresql+psycopg://{address}"


def test_sqlite_url_is_unchanged():
    assert Settings(database_url="sqlite://", _env_file=None).database_url == "sqlite://"
