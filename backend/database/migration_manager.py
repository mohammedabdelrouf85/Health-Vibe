"""
Health Vibe AI - Database Migration Management & Automation Engine
File: backend/database/migration_manager.py

Complies with:
- Egyptian Personal Data Protection Law 151/2020 Article 12 (Audit & Data Integrity).
- HIPAA Security Rule § 164.312 (Data Integrity Controls).

Features:
- Programmatic Alembic upgrade, downgrade, history, and status APIs.
- Zero-Patient-Data-Loss verification: snapshot pre/post migration row counts.
- Non-destructive dry-run DDL generation for pre-deployment DBA review.
- Dynamic connection injection for transactional test harnesses.
"""

import os
import io
import sys
from typing import Dict, List, Optional, Any, Tuple
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Connection, Engine

from alembic.config import Config
from alembic import command
from alembic.script import ScriptDirectory
from alembic.migration import MigrationContext

from backend.database.migration_security import (
    MigrationSecurityGuard,
    DestructiveDDLBlockedError,
    InsecureConnectionError
)

class ZeroDataLossViolation(Exception):
    """Raised when migration alters or decreases clinical patient data unexpectedly."""
    pass

class MigrationManager:
    """
    Automates and governs schema migrations across development,
    staging, and multi-tenant production PostgreSQL instances.
    """
    def __init__(self, config_path: Optional[str] = None, database_url: Optional[str] = None):
        self.root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
        self.config_path = config_path or os.path.join(self.root_dir, 'alembic.ini')
        
        if not os.path.exists(self.config_path):
            raise FileNotFoundError(f"Alembic config not found at: {self.config_path}")

        self.alembic_cfg = Config(self.config_path)
        self.security_guard = MigrationSecurityGuard()
        
        # Override script location to absolute path
        script_location = os.path.join(self.root_dir, 'migrations', 'alembic')
        self.alembic_cfg.set_main_option('script_location', script_location)
        
        if database_url:
            self.alembic_cfg.set_main_option('sqlalchemy.url', database_url)
            self.database_url = database_url
        else:
            self.database_url = os.getenv('DATABASE_URL', self.alembic_cfg.get_main_option('sqlalchemy.url'))

    def get_script_directory(self) -> ScriptDirectory:
        """Returns the Alembic ScriptDirectory object."""
        return ScriptDirectory.from_config(self.alembic_cfg)

    def get_head_revision(self) -> str:
        """Returns the latest revision ID available in the script directory."""
        scripts = self.get_script_directory()
        return scripts.get_current_head()

    def get_history(self) -> List[Dict[str, Any]]:
        """Returns chronological list of all migration revisions."""
        scripts = self.get_script_directory()
        history = []
        for script in scripts.walk_revisions(base="base", head="head"):
            history.append({
                "revision": script.revision,
                "down_revision": script.down_revision,
                "description": script.doc.strip().split("\n")[0] if script.doc else "",
                "branch_labels": script.branch_labels,
                "dependencies": getattr(script, 'dependencies', None)
            })
        return list(reversed(history))

    def get_current_revision(self, connection: Optional[Connection] = None) -> Optional[str]:
        """Inspects target database to retrieve the active revision hash."""
        def _get_rev(conn: Connection) -> Optional[str]:
            context = MigrationContext.configure(conn)
            return context.get_current_revision()

        if connection:
            return _get_rev(connection)
        
        engine = create_engine(self.database_url)
        with engine.connect() as conn:
            return _get_rev(conn)

    def snapshot_table_counts(self, connection: Connection, tables: List[str]) -> Dict[str, int]:
        """Captures row counts for specified tables before migration."""
        counts = {}
        inspector = inspect(connection)
        existing_tables = inspector.get_table_names()
        
        for table in tables:
            if table in existing_tables:
                result = connection.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar()
                counts[table] = int(result or 0)
            else:
                counts[table] = 0
        return counts

    def verify_zero_data_loss(
        self,
        pre_counts: Dict[str, int],
        post_counts: Dict[str, int],
        critical_tables: Optional[List[str]] = None
    ) -> bool:
        """
        Enforces Zero-Patient-Data-Loss Invariant:
        Row counts in critical clinical tables must never decrease during upgrades.
        """
        targets = critical_tables or ["patients", "assessments", "reviews", "reports", "appointments"]
        violations = []

        for table in targets:
            pre = pre_counts.get(table, 0)
            post = post_counts.get(table, 0)
            if post < pre:
                violations.append(
                    f"CRITICAL: Table '{table}' lost data! Pre-migration: {pre}, Post-migration: {post} (Drop: {pre - post})"
                )

        if violations:
            raise ZeroDataLossViolation("\n".join(violations))

        return True

    def upgrade(
        self,
        revision: str = "head",
        connection: Optional[Connection] = None,
        verify_data_loss: bool = True
    ) -> Dict[str, Any]:
        """
        Executes database upgrade to target revision with automatic pre/post verification.
        """
        clinical_tables = ["patients", "assessments", "reviews", "reports", "appointments", "clinics", "users"]
        pre_counts = {}
        
        def _run_upgrade(conn: Connection):
            nonlocal pre_counts
            if verify_data_loss:
                pre_counts = self.snapshot_table_counts(conn, clinical_tables)
            
            # Inject connection to prevent multiple engine creations
            self.alembic_cfg.attributes['connection'] = conn
            command.upgrade(self.alembic_cfg, revision)
            
            post_counts = {}
            if verify_data_loss:
                post_counts = self.snapshot_table_counts(conn, clinical_tables)
                self.verify_zero_data_loss(pre_counts, post_counts, clinical_tables)

            current = self.get_current_revision(conn)
            audit_hash = self.security_guard.record_migration_audit_entry(
                conn, revision_id=current or revision, action="ALEMBIC_UPGRADE"
            )
            return {
                "success": True,
                "current_revision": current,
                "pre_counts": pre_counts,
                "post_counts": post_counts,
                "audit_hash": audit_hash
            }

        self.security_guard.validate_connection_security(self.database_url, os.getenv("APP_ENV", "development"))

        if connection:
            return _run_upgrade(connection)
        
        engine = create_engine(self.database_url)
        with engine.begin() as conn:
            return _run_upgrade(conn)

    def downgrade(
        self,
        revision: str,
        connection: Optional[Connection] = None
    ) -> Dict[str, Any]:
        """
        Reverts database schema to specified revision or 'base'.
        """
        def _run_downgrade(conn: Connection):
            self.alembic_cfg.attributes['connection'] = conn
            command.downgrade(self.alembic_cfg, revision)
            current = self.get_current_revision(conn)
            audit_hash = self.security_guard.record_migration_audit_entry(
                conn, revision_id=revision, action="ALEMBIC_DOWNGRADE"
            )
            return {
                "success": True,
                "target_revision": revision,
                "current_revision": current,
                "audit_hash": audit_hash
            }

        self.security_guard.validate_connection_security(self.database_url, os.getenv("APP_ENV", "development"))

        if connection:
            return _run_downgrade(connection)

        engine = create_engine(self.database_url)
        with engine.begin() as conn:
            return _run_downgrade(conn)

    def generate_dry_run_sql(self, start_rev: str = "base", target_rev: str = "head") -> str:
        """
        Generates offline SQL DDL script for review by DBA before production rollout.
        """
        buffer = io.StringIO()
        old_stdout = sys.stdout
        sys.stdout = buffer
        try:
            command.upgrade(self.alembic_cfg, f"{start_rev}:{target_rev}", sql=True)
        finally:
            sys.stdout = old_stdout

        return buffer.getvalue()
