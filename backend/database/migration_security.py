"""
Health Vibe AI - Database Migration Security, Encryption & Isolation Guard
File: backend/database/migration_security.py

Compliance:
- Egyptian Personal Data Protection Law No. 151 of 2020 (Articles 12, 13 & 14).
- HIPAA Security Rule § 164.312 (Data Integrity, At-Rest Encryption & AEAD).
- NIST SP 800-38D (AES-256-GCM Authenticated Encryption with Associated Data).

Features:
1. Destructive DDL Blocker: Prevents accidental DROP TABLE, TRUNCATE, or column drops on clinical entities.
2. Zero-PHI Migration Log Scrubber: Sanitizes SQL statements and execution traces before logging.
3. AES-256-GCM Patient Vault Field Migration: Encrypts sensitive fields with cryptographic tenant binding.
4. Cryptographic Migration Audit Chaining: Records tamper-evident hash chains in audit_logs.
5. Multi-Tenant Isolation Barrier: Blocks cross-tenant data operations during migrations.
6. TLS / SSL Connection Security Enforcement: Validates SSL parameters for cloud deployments.
"""

import re
import os
import json
import base64
import hashlib
import datetime
from typing import Dict, Any, Optional, List, Tuple
from sqlalchemy import text, inspect
from sqlalchemy.engine import Connection

from backend.database.security import VaultEncryptionService, AuditLogChainService

class DestructiveDDLBlockedError(Exception):
    """Raised when an unauthorized destructive DDL operation is attempted on clinical tables."""
    pass

class TenantIsolationViolation(Exception):
    """Raised when cross-tenant data leak or un-scoped multi-tenant modification is detected."""
    pass

class InsecureConnectionError(Exception):
    """Raised when database connection lacks required encryption (TLS / sslmode=verify-full)."""
    pass

class MigrationSecurityGuard:
    """
    Enforces security, encryption, and multi-tenant isolation guardrails
    during Alembic database schema migrations.
    """

    PROTECTED_CLINICAL_TABLES = Object_freeze = (
        "patients",
        "assessments",
        "reviews",
        "reports",
        "appointments",
        "users",
        "clinics",
        "audit_logs"
    )

    DESTRUCTIVE_DDL_PATTERNS = [
        re.compile(r"\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-zA-Z0-9_]+)", re.IGNORECASE),
        re.compile(r"\bTRUNCATE\s+(?:TABLE\s+)?([a-zA-Z0-9_]+)", re.IGNORECASE),
        re.compile(r"\bALTER\s+TABLE\s+([a-zA-Z0-9_]+)\s+DROP\s+COLUMN", re.IGNORECASE),
    ]

    EMERGENCY_OVERRIDE_ENV_VAR = "HEALTHVIBE_EMERGENCY_SCHEMA_OVERRIDE_TOKEN"

    def __init__(self, vault_service: Optional[VaultEncryptionService] = None):
        self.vault_service = vault_service or VaultEncryptionService()

    # =========================================================================
    # 1. Zero-PHI Migration Log Scrubber
    # =========================================================================
    @classmethod
    def scrub_sql_log(cls, sql_text: str) -> str:
        """
        Redacts Egyptian National IDs, phone numbers, emails, passwords,
        and secret keys from SQL text and migration error messages.
        """
        if not sql_text or not isinstance(sql_text, str):
            return str(sql_text)

        # 14-digit Egyptian National ID starting with 2 or 3
        nid_regex = r"\b[23]\d{13}\b"
        # Egyptian mobile numbers
        phone_regex = r"\b(?:\+?20|0)?1[0125]\d{8}\b"
        # Email addresses
        email_regex = r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
        # Password hashes or JWT tokens
        jwt_token_regex = r"eyJ[A-Za-z0-9-_]+\.eyJ[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+"
        password_kw_regex = r"(?:password|secret|key|token)\s*=\s*['\"][^'\"]+['\"]"

        scrubbed = re.sub(nid_regex, "[NID_REDACTED]", sql_text)
        scrubbed = re.sub(phone_regex, "[PHONE_REDACTED]", scrubbed)
        scrubbed = re.sub(email_regex, "[EMAIL_REDACTED]", scrubbed)
        scrubbed = re.sub(jwt_token_regex, "[JWT_REDACTED]", scrubbed)
        scrubbed = re.sub(password_kw_regex, "credential=[REDACTED]", scrubbed, flags=re.IGNORECASE)

        return scrubbed

    # Alias for convenience across services
    scrub_phi_from_logs = scrub_sql_log

    # =========================================================================
    # 2. Destructive DDL Blocker & Detection
    # =========================================================================
    @classmethod
    def detect_destructive_ddl(cls, sql_text: str) -> Tuple[bool, List[str]]:
        """
        Inspects SQL script for destructive operations (DROP/TRUNCATE) on protected tables.
        Returns (is_destructive, warnings).
        """
        if not sql_text or not isinstance(sql_text, str):
            return (False, [])
        cleaned_sql = re.sub(r"--.*$", "", sql_text, flags=re.MULTILINE)
        cleaned_sql = re.sub(r"/\*.*?\*/", "", cleaned_sql, flags=re.DOTALL).strip()
        warnings = []
        for pattern in cls.DESTRUCTIVE_DDL_PATTERNS:
            for match in pattern.finditer(cleaned_sql):
                target_table = match.group(1).lower().strip()
                if target_table in cls.PROTECTED_CLINICAL_TABLES:
                    warnings.append(
                        f"Destructive operation detected on clinical table '{target_table}': {match.group(0)}"
                    )
        return (len(warnings) > 0, warnings)

    @classmethod
    def verify_emergency_override_token(cls, token: Optional[str]) -> bool:
        """Verifies if the emergency override token is valid and authorized."""
        expected_token = os.getenv(cls.EMERGENCY_OVERRIDE_ENV_VAR)
        return bool(
            expected_token
            and token
            and token.strip() == expected_token.strip()
            and len(expected_token.strip()) >= 32
        )

    @classmethod
    def validate_ddl_statement(
        cls,
        statement: str,
        override_token: Optional[str] = None
    ) -> bool:
        """
        Inspects SQL DDL statements and prevents dropping or truncating
        protected clinical tables without explicit verified emergency token.
        """
        cleaned_sql = re.sub(r"--.*$", "", statement, flags=re.MULTILINE)
        cleaned_sql = re.sub(r"/\*.*?\*/", "", cleaned_sql, flags=re.DOTALL).strip()

        for pattern in cls.DESTRUCTIVE_DDL_PATTERNS:
            match = pattern.search(cleaned_sql)
            if match:
                target_table = match.group(1).lower().strip()
                if target_table in cls.PROTECTED_CLINICAL_TABLES:
                    # Check emergency override token
                    expected_token = os.getenv(cls.EMERGENCY_OVERRIDE_ENV_VAR)
                    if (
                        expected_token
                        and override_token
                        and override_token.strip() == expected_token.strip()
                        and len(expected_token.strip()) >= 32
                    ):
                        # Authorized with verified emergency token
                        return True

                    raise DestructiveDDLBlockedError(
                        f"CRITICAL SECURITY ALERT: Destructive DDL statement on clinical table '{target_table}' "
                        f"was BLOCKED to prevent patient data loss.\nStatement: '{cls.scrub_sql_log(statement)}'\n"
                        f"Requires valid {cls.EMERGENCY_OVERRIDE_ENV_VAR}."
                    )

        return True

    # =========================================================================
    # 3. Patient Vault Field Migration with AES-256-GCM AEAD
    # =========================================================================
    def migrate_plaintext_to_vault(
        self,
        connection: Connection,
        table_name: str,
        id_column: str,
        plaintext_column: str,
        vault_column: str,
        tenant_column: str = "clinic_id",
        batch_size: int = 100
    ) -> Dict[str, Any]:
        """
        Cryptographically converts unencrypted patient identifiers into AES-256-GCM
        authenticated envelopes, binding each encryption to its tenant ID (AAD).
        """
        select_sql = text(
            f"SELECT {id_column}, {tenant_column}, {plaintext_column} "
            f"FROM {table_name} "
            f"WHERE {plaintext_column} IS NOT NULL AND ({vault_column} IS NULL OR {vault_column} = '')"
        )
        rows = connection.execute(select_sql).fetchall()

        migrated_count = 0
        for row in rows:
            record_id = row[0]
            tenant_id = str(row[1]) if row[1] else "GLOBAL_TENANT"
            plaintext_data = row[2]

            # Cryptographic Tenant Binding: tenant_id is supplied as Associated Data (AAD)
            associated_data = tenant_id.encode("utf-8")
            payload = {"raw": plaintext_data, "migrated_at": datetime.datetime.utcnow().isoformat()}

            encrypted_envelope = self.vault_service.encrypt_vault(payload, associated_data=associated_data)
            envelope_json = json.dumps(encrypted_envelope)

            update_sql = text(
                f"UPDATE {table_name} "
                f"SET {vault_column} = :vault_val, {plaintext_column} = NULL "
                f"WHERE {id_column} = :rec_id"
            )
            connection.execute(update_sql, {"vault_val": envelope_json, "rec_id": record_id})
            migrated_count += 1

        return {
            "table": table_name,
            "migrated_records": migrated_count,
            "key_id": self.vault_service.active_key_id
        }

    # =========================================================================
    # 4. Multi-Tenant Isolation Barrier
    # =========================================================================
    @classmethod
    def enforce_tenant_isolation(
        cls,
        sql_query: str,
        tenant_id: str,
        required_filter_col: str = "clinic_id"
    ) -> bool:
        """
        Validates that data manipulation queries executed during migrations
        explicitly filter by tenant_id to prevent cross-tenant data leaks.
        """
        if not tenant_id or not isinstance(tenant_id, str):
            raise TenantIsolationViolation("Invalid or empty tenant_id in isolation check.")

        # If query modifies data, it must reference the required tenant filter column
        upper_sql = sql_query.upper()
        if any(keyword in upper_sql for keyword in ["UPDATE ", "DELETE ", "INSERT INTO "]):
            if required_filter_col.upper() not in upper_sql:
                raise TenantIsolationViolation(
                    f"Cross-tenant risk: Migration query lacks required '{required_filter_col}' constraint.\n"
                    f"Query: {cls.scrub_sql_log(sql_query)}"
                )

        return True

    # =========================================================================
    # 5. Tamper-Evident Migration Audit Chaining (Law 151/2020)
    # =========================================================================
    @classmethod
    def record_migration_audit_entry(
        cls,
        connection: Connection,
        revision_id: str,
        action: str = "ALEMBIC_SCHEMA_MIGRATION",
        operator: str = "SYSTEM_MIGRATION_RUNNER",
        clinic_id: Optional[str] = None
    ) -> str:
        """
        Appends an immutable cryptographic record to audit_logs, preserving
        chain continuity for regulatory forensic audits.
        """
        inspector = inspect(connection)
        if "audit_logs" not in inspector.get_table_names():
            return "NO_AUDIT_TABLE"

        # Fetch last record hash
        last_hash_row = connection.execute(
            text("SELECT current_hash FROM audit_logs ORDER BY id DESC LIMIT 1")
        ).fetchone()

        prev_hash = last_hash_row[0] if last_hash_row else AuditLogChainService.GENESIS_HASH
        timestamp_str = datetime.datetime.utcnow().isoformat() + "Z"

        details = {
            "revision_id": revision_id,
            "operator": operator,
            "migration_verified": True
        }

        current_hash = AuditLogChainService.calculate_record_hash(
            prev_record_hash=prev_hash,
            clinic_id=clinic_id,
            action=action,
            entity_name="database_schema",
            entity_id=revision_id,
            user_id=operator,
            timestamp_str=timestamp_str,
            details_json=details
        )

        col_names = [c["name"] for c in inspector.get_columns("audit_logs")]
        has_new_hash_cols = "prev_record_hash" in col_names

        dialect = connection.dialect.name
        if dialect == "sqlite":
            next_id = (connection.execute(text("SELECT COALESCE(MAX(id), 0) + 1 FROM audit_logs")).scalar()) or 1
            if has_new_hash_cols:
                insert_sql = text(
                    "INSERT INTO audit_logs (id, clinic_id, user_id, action, entity_type, entity_id, encrypted_diff, previous_hash, current_hash, prev_record_hash, curr_record_hash) "
                    "VALUES (:id, :cid, :uid, :act, :etype, :eid, :diff, :prev, :curr, :prev, :curr)"
                )
            else:
                insert_sql = text(
                    "INSERT INTO audit_logs (id, clinic_id, user_id, action, entity_type, entity_id, encrypted_diff, previous_hash, current_hash) "
                    "VALUES (:id, :cid, :uid, :act, :etype, :eid, :diff, :prev, :curr)"
                )
            connection.execute(insert_sql, {
                "id": next_id,
                "cid": clinic_id,
                "uid": operator,
                "act": action,
                "etype": "database_schema",
                "eid": revision_id,
                "diff": json.dumps(details),
                "prev": prev_hash,
                "curr": current_hash
            })
        else:
            if has_new_hash_cols:
                insert_sql = text(
                    "INSERT INTO audit_logs (clinic_id, user_id, action, entity_type, entity_id, encrypted_diff, previous_hash, current_hash, prev_record_hash, curr_record_hash) "
                    "VALUES (:cid, :uid, :act, :etype, :eid, :diff, :prev, :curr, :prev, :curr)"
                )
            else:
                insert_sql = text(
                    "INSERT INTO audit_logs (clinic_id, user_id, action, entity_type, entity_id, encrypted_diff, previous_hash, current_hash) "
                    "VALUES (:cid, :uid, :act, :etype, :eid, :diff, :prev, :curr)"
                )
            connection.execute(insert_sql, {
                "cid": clinic_id,
                "uid": operator,
                "act": action,
                "etype": "database_schema",
                "eid": revision_id,
                "diff": json.dumps(details),
                "prev": prev_hash,
                "curr": current_hash
            })

        return current_hash

    # =========================================================================
    # 6. TLS / SSL Connection Security Enforcement
    # =========================================================================
    @classmethod
    def validate_connection_security(
        cls,
        database_url: str,
        environment: str = "production"
    ) -> bool:
        """
        Ensures production database connections mandate SSL encryption
        (sslmode=verify-full or sslmode=require) to prevent MITM tampering.
        """
        url_lower = database_url.lower()

        # In-memory SQLite or local testing paths
        if "sqlite" in url_lower:
            return True

        # In production or staging, PostgreSQL connections must mandate strict SSL
        if environment in ("production", "staging"):
            if "sslmode=verify-full" not in url_lower and "sslmode=require" not in url_lower:
                raise InsecureConnectionError(
                    f"SECURITY REJECTION: Database connection for environment '{environment}' "
                    f"must specify sslmode=verify-full or sslmode=require to protect patient data in transit."
                )

        return True
