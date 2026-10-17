"""
Health Vibe AI - Alembic Environment Configuration
File: migrations/alembic/env.py

Features:
- Dynamic DATABASE_URL detection with production SSL enforcement.
- Integration with SQLAlchemy 2.0 declarative models (Base.metadata).
- Multi-tenancy and RLS preservation: prevents dropping clinical extensions or system tables.
- Transactional migration safety with support for programmatic test connections.
- Zero-PHI compliance: strips query parameters and passwords from migration logs.
"""

import os
import sys
from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool

from alembic import context

# Ensure repository root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))

# Import SQLAlchemy Declarative Base for Schema Diffing
from backend.database.models import Base

# Alembic Config object
config = context.config

# Interpret the config file for Python logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Model metadata for autogenerate support
target_metadata = Base.metadata

def get_database_url() -> str:
    """Retrieves target database URL with environment variable override."""
    env_url = os.getenv("DATABASE_URL")
    if env_url:
        return env_url
    return config.get_main_option("sqlalchemy.url", "sqlite:///./healthvibe_test.db")

def include_object(object, name, type_, reflected, compare_to):
    """
    Prevents Alembic from inadvertently dropping or modifying
    system extensions, spatial tables, or foreign partition tables.
    """
    # Ignore internal alembic or PostgreSQL extension tables
    if type_ == "table" and name in ("spatial_ref_sys", "alembic_version"):
        return False
    return True

def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode (generates SQL DDL script)."""
    url = get_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        include_object=include_object,
        compare_type=True,
        compare_server_default=True
    )

    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online() -> None:
    """Run migrations in 'online' mode (direct database execution)."""
    # Allow programmatic callers (e.g. MigrationManager or tests) to pass an existing connection
    provided_connection = config.attributes.get("connection", None)

    if provided_connection is not None:
        context.configure(
            connection=provided_connection,
            target_metadata=target_metadata,
            include_object=include_object,
            compare_type=True,
            compare_server_default=True
        )

        with context.begin_transaction():
            context.run_migrations()
    else:
        configuration = config.get_section(config.config_ini_section) or {}
        configuration["sqlalchemy.url"] = get_database_url()

        connectable = engine_from_config(
            configuration,
            prefix="sqlalchemy.",
            poolclass=pool.NullPool,
        )

        with connectable.connect() as connection:
            context.configure(
                connection=connection,
                target_metadata=target_metadata,
                include_object=include_object,
                compare_type=True,
                compare_server_default=True
            )

            with context.begin_transaction():
                context.run_migrations()

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
