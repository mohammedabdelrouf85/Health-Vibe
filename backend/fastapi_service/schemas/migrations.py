"""
Health Vibe AI - Database Migrations Pydantic Schemas
Defines request and response contracts for Alembic migrations, Zero-Data-Loss verification,
Dry-Run previews, and Law 151/2020 cryptographic audit ledgers.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class MigrationRevisionInfo(BaseModel):
    revision: str = Field(..., description="Alembic revision hash/identifier")
    down_revision: Optional[str] = Field(None, description="Preceding revision identifier in linear DAG")
    title: str = Field(..., description="Short Arabic/English title of migration")
    doc: Optional[str] = Field(None, description="Detailed docstring of changes")
    is_current: bool = Field(False, description="Whether database is currently at this revision")
    is_applied: bool = Field(False, description="Whether this revision has been executed")


class MigrationStatusResponse(BaseModel):
    current_revision: Optional[str] = Field(None, description="Active database revision")
    head_revision: str = Field(..., description="Latest available revision in migrations tree")
    is_synced: bool = Field(..., description="True if current_revision == head_revision")
    status: str = Field(..., description="Status badge: synced | pending_upgrades | divergent")
    total_revisions: int = Field(..., description="Total revisions declared in DAG")
    applied_revisions: List[str] = Field(default_factory=list, description="List of applied revision IDs")
    pending_revisions: List[str] = Field(default_factory=list, description="List of unapplied revision IDs")
    database_engine: str = Field(..., description="Underlying database dialect (postgresql, sqlite)")
    zero_data_loss_active: bool = Field(True, description="Zero-Patient-Data-Loss tripwire status")
    timestamp: str = Field(..., description="ISO 8601 UTC timestamp")


class MigrationHistoryResponse(BaseModel):
    history: List[MigrationRevisionInfo] = Field(..., description="Chronological DAG migration list")
    current_revision: Optional[str] = Field(None, description="Active database revision")
    head_revision: str = Field(..., description="Target head revision")


class MigrationDryRunRequest(BaseModel):
    target_revision: str = Field("head", description="Target revision or 'head'")
    direction: str = Field("upgrade", description="Migration direction: 'upgrade' or 'downgrade'")


class MigrationDryRunResponse(BaseModel):
    target_revision: str = Field(..., description="Target revision")
    direction: str = Field(..., description="Migration direction")
    sql_script: str = Field(..., description="Sanitized Zero-PHI static SQL statements")
    is_destructive_detected: bool = Field(False, description="Whether DROP/TRUNCATE was detected")
    destructive_warnings: List[str] = Field(default_factory=list, description="List of security warnings")
    generated_at: str = Field(..., description="ISO 8601 UTC generation timestamp")


class MigrationExecuteRequest(BaseModel):
    target_revision: str = Field("head", description="Target revision or 'head'")
    direction: str = Field("upgrade", description="Migration direction: 'upgrade' or 'downgrade'")
    verify_data_loss: bool = Field(True, description="Strict enforcement of Zero-Patient-Data-Loss snapshotting")
    operator_notes: Optional[str] = Field(None, description="Optional clinical/ops changelog note")
    emergency_override_token: Optional[str] = Field(None, description="Cryptographic override token for destructive DDL")


class MigrationExecuteResponse(BaseModel):
    success: bool = Field(..., description="Execution outcome")
    previous_revision: Optional[str] = Field(None, description="Starting revision")
    current_revision: Optional[str] = Field(None, description="Resulting revision after migration")
    applied_steps: List[str] = Field(default_factory=list, description="Revisions traversed")
    audit_hash: Optional[str] = Field(None, description="SHA-256 cryptographic audit record hash")
    pre_record_counts: Dict[str, int] = Field(default_factory=dict, description="Table rows before migration")
    post_record_counts: Dict[str, int] = Field(default_factory=dict, description="Table rows after migration")
    message_ar: str = Field(..., description="User-friendly Arabic status message")
    executed_at: str = Field(..., description="ISO 8601 UTC execution timestamp")


class MigrationAuditLogItem(BaseModel):
    id: int = Field(..., description="Audit record monotonic ID")
    action: str = Field(..., description="Migration action name")
    revision_id: str = Field(..., description="Alembic revision hash")
    operator: str = Field(..., description="System or user actor")
    previous_hash: str = Field(..., description="SHA-256 previous hash link")
    current_hash: str = Field(..., description="SHA-256 current hash link")
    timestamp: str = Field(..., description="ISO 8601 UTC timestamp")
    is_genesis: bool = Field(False, description="True if first root entry")


class MigrationAuditLogsResponse(BaseModel):
    logs: List[MigrationAuditLogItem] = Field(..., description="Ordered cryptographic audit logs")
    total_entries: int = Field(..., description="Total audit records")
    chain_valid: bool = Field(..., description="True if SHA-256 audit chain is unbroken")
    forensic_status: str = Field(..., description="Statutory forensic compliance description")


class MigrationIntegrityResponse(BaseModel):
    chain_valid: bool = Field(..., description="Cryptographic chain validity")
    schema_drift_detected: bool = Field(False, description="True if physical DB drifts from SQLAlchemy ORM")
    discrepancies: List[str] = Field(default_factory=list, description="List of schema discrepancies if any")
    verified_at: str = Field(..., description="Verification timestamp")
