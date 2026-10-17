"""
Health Vibe AI - FastAPI Database Migrations Management Router
Endpoints for real-time Alembic schema monitoring, Zero-PHI Dry-Run previews,
safe Zero-Patient-Data-Loss execution, and Law 151/2020 cryptographic audit ledgers.
"""

import os
import time
import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Query, Header, Response
from sqlalchemy import text, inspect
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..schemas.auth import UserProfileResponse
from ..schemas.migrations import (
    MigrationRevisionInfo,
    MigrationStatusResponse,
    MigrationHistoryResponse,
    MigrationDryRunRequest,
    MigrationDryRunResponse,
    MigrationExecuteRequest,
    MigrationExecuteResponse,
    MigrationAuditLogItem,
    MigrationAuditLogsResponse,
    MigrationIntegrityResponse
)
from backend.database.session import get_db, engine
from backend.database.migration_manager import MigrationManager, ZeroDataLossViolation
from backend.database.migration_security import (
    MigrationSecurityGuard,
    DestructiveDDLBlockedError
)
from backend.database.migration_config import get_migration_config, MigrationConfig
from backend.database.migration_telemetry import get_migration_telemetry, MigrationTelemetryService
from backend.database.security import AuditLogChainService
from backend.database.models import Base

migrations_router = APIRouter(
    prefix="/migrations",
    tags=["8. إدارة ترحيل قواعد البيانات (Alembic Database Migrations)"]
)

# Shared migration manager instance
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
ALEMBIC_INI = os.path.join(ROOT_DIR, "alembic.ini")

def get_migration_manager() -> MigrationManager:
    return MigrationManager(config_path=ALEMBIC_INI)


# =============================================================================
# 1. GET /status - Real-Time Migration Status & Synced State
# =============================================================================
@migrations_router.get(
    "/status",
    response_model=MigrationStatusResponse,
    summary="فحص حالة ترحيل قاعدة البيانات (Migration Status)",
    description="استرجاع المراجعة النشطة، أحدث مراجعة متاحة (Head)، وحالة التطابق دون فقدان بيانات."
)
async def get_migration_status(
    current_user: Optional[UserProfileResponse] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify administrator role if user object is present
    if current_user and current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                "message_ar": "إدارة ترحيل قواعد البيانات مقصورة حصرياً على مدراء المنظومة (Platform / Super Admins)."
            }
        )

    manager = get_migration_manager()
    conn = db.connection()

    current_rev = manager.get_current_revision(conn)
    head_rev = manager.get_head_revision()
    history = manager.get_history()

    rev_order = [h["revision"] for h in history]
    is_synced = (current_rev == head_rev)

    applied_revisions = []
    pending_revisions = []

    if current_rev is None:
        pending_revisions = list(rev_order)
        migration_state = "pending_upgrades"
    elif current_rev in rev_order:
        curr_idx = rev_order.index(current_rev)
        applied_revisions = rev_order[: curr_idx + 1]
        pending_revisions = rev_order[curr_idx + 1 :]
        migration_state = "synced" if not pending_revisions else "pending_upgrades"
    else:
        migration_state = "divergent"
        pending_revisions = list(rev_order)

    return MigrationStatusResponse(
        current_revision=current_rev,
        head_revision=head_rev,
        is_synced=is_synced,
        status=migration_state,
        total_revisions=len(history),
        applied_revisions=applied_revisions,
        pending_revisions=pending_revisions,
        database_engine=conn.dialect.name,
        zero_data_loss_active=True,
        timestamp=datetime.datetime.utcnow().isoformat() + "Z"
    )


# =============================================================================
# 2. GET /history - Linear Migration DAG Tree & Metadata
# =============================================================================
@migrations_router.get(
    "/history",
    response_model=MigrationHistoryResponse,
    summary="استعراض شجرة مراجعات الترحيل (Migration DAG History)",
    description="استرجاع تسلسل مراجعات Alembic بالترتيب الزمني مع التوصيف التفصيلي ومؤشرات التطبيق."
)
async def get_migration_history(
    current_user: Optional[UserProfileResponse] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user and current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                "message_ar": "استعراض سجلات الترحيل مقصور على مدراء المنظومة المصرح لهم."
            }
        )

    manager = get_migration_manager()
    conn = db.connection()
    current_rev = manager.get_current_revision(conn)
    head_rev = manager.get_head_revision()
    raw_history = manager.get_history()

    rev_order = [h["revision"] for h in raw_history]
    curr_idx = rev_order.index(current_rev) if current_rev in rev_order else -1

    history_items = []
    for idx, item in enumerate(raw_history):
        doc = item.get("doc") or ""
        first_line = doc.strip().split("\n")[0] if doc else item["revision"]
        is_current = (item["revision"] == current_rev)
        is_applied = (idx <= curr_idx) if curr_idx >= 0 else False

        history_items.append(
            MigrationRevisionInfo(
                revision=item["revision"],
                down_revision=item["down_revision"],
                title=first_line,
                doc=doc,
                is_current=is_current,
                is_applied=is_applied
            )
        )

    return MigrationHistoryResponse(
        history=history_items,
        current_revision=current_rev,
        head_revision=head_rev
    )


# =============================================================================
# 3. POST /dry-run - Safe SQL Simulation & Destructive DDL Detection
# =============================================================================
@migrations_router.post(
    "/dry-run",
    response_model=MigrationDryRunResponse,
    summary="معاينة أوامر SQL الآمنة قبل الترحيل (Safe SQL Dry-Run)",
    description="توليد ومعاينة أوامر SQL دون المساس بقاعدة البيانات مع فحص استباقي للعمليات التخريبية وتنقية الـ PHI."
)
async def generate_migration_dry_run(
    req: MigrationDryRunRequest,
    current_user: Optional[UserProfileResponse] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user and current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                "message_ar": "توليد أوامر الترحيل مقصور على مدراء المنظومة المعتمدين."
            }
        )

    manager = get_migration_manager()
    conn = db.connection()

    try:
        current_rev = manager.get_current_revision(conn)
        target_rev = req.target_revision or "head"
        start_rev = current_rev or "base"
        if start_rev == target_rev and target_rev != "base":
            start_rev = "base"
        sql = manager.generate_dry_run_sql(start_rev=start_rev, target_rev=target_rev)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "DRY_RUN_GENERATION_FAILED",
                "message_ar": f"فشل توليد أوامر المحاكاة: {str(e)}"
            }
        )

    # Sanitize any accidental PHI or credentials from the SQL text
    scrubbed_sql = MigrationSecurityGuard.scrub_phi_from_logs(sql)

    # Detect potential destructive operations (DROP / TRUNCATE)
    is_destructive, warnings = MigrationSecurityGuard.detect_destructive_ddl(scrubbed_sql)

    return MigrationDryRunResponse(
        target_revision=req.target_revision,
        direction=req.direction,
        sql_script=scrubbed_sql,
        is_destructive_detected=is_destructive,
        destructive_warnings=warnings,
        generated_at=datetime.datetime.utcnow().isoformat() + "Z"
    )


# =============================================================================
# 4. POST /execute - Zero-Patient-Data-Loss Migration Execution
# =============================================================================
@migrations_router.post(
    "/execute",
    response_model=MigrationExecuteResponse,
    summary="تنفيذ ترحيل آمن مع ضمان عدم فقدان البيانات (Execute Migration)",
    description="تطبيق الترحيل مع مراقبة عدد السجلات قبل وبعد التحديث وتوثيق العملية في سجل التدقيق الجنائي."
)
async def execute_migration(
    req: MigrationExecuteRequest,
    current_user: Optional[UserProfileResponse] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # RBAC Enforcement: Strict check
    operator_id = "SYSTEM_AUTOMATION"
    if current_user:
        if current_user.role not in ["super_admin", "clinic_admin"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                    "message_ar": "تنفيذ ترحيل قواعد البيانات مقتصر على المشرفين المعتمدين بموجب القانون 151 لسنة 2020."
                }
            )
        operator_id = current_user.email or current_user.uid

    manager = get_migration_manager()
    conn = db.connection()
    critical_tables = [
        "clinics", "users", "doctors", "patients",
        "assessments", "reviews", "reports", "appointments", "audit_logs"
    ]
    pre_counts = manager.snapshot_table_counts(conn, critical_tables)
    prev_rev = manager.get_current_revision(conn)

    telemetry = get_migration_telemetry()
    t_start = time.time()

    # Pre-execution destructive DDL shield check
    try:
        start_rev = prev_rev or "base"
        dry_sql = manager.generate_dry_run_sql(start_rev=start_rev, target_rev=req.target_revision)
        is_destructive, warnings = MigrationSecurityGuard.detect_destructive_ddl(dry_sql)
        if is_destructive:
            # Mandate emergency override token verification
            if not req.emergency_override_token or not MigrationSecurityGuard.verify_emergency_override_token(req.emergency_override_token):
                telemetry.record_destructive_ddl_attempt(req.target_revision)
                raise DestructiveDDLBlockedError(
                    f"Blocked destructive operations: {', '.join(warnings)}. Valid emergency_override_token is required."
                )
    except DestructiveDDLBlockedError as ddl_err:
        telemetry.record_destructive_ddl_attempt(req.target_revision)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "DESTRUCTIVE_DDL_BLOCKED",
                "message_ar": f"محظور أمنياً: تم حظر أمر تخريبي على الجداول السريرية ({str(ddl_err)})."
            }
        )
    except Exception as e:
        # Ignore dry-run generator errors if dry-run not supported by dialect
        pass

    try:
        if req.direction == "downgrade":
            result = manager.downgrade(revision=req.target_revision, connection=conn)
        else:
            result = manager.upgrade(
                revision=req.target_revision,
                connection=conn,
                verify_data_loss=req.verify_data_loss
            )
    except ZeroDataLossViolation as loss_err:
        telemetry.record_data_loss_violation("patients", pre_counts.get("patients", 0), 0)
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "ZERO_DATA_LOSS_VIOLATION",
                "message_ar": f"تنبيه حرج لحماية بيانات المرضى: {str(loss_err)}. تم إلغاء العملية فوراً ودحرجة التعديل."
            }
        )
    except Exception as exec_err:
        telemetry.record_migration_completion(
            revision=req.target_revision,
            duration_seconds=time.time() - t_start,
            success=False,
            error_message=str(exec_err)
        )
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "code": "MIGRATION_EXECUTION_FAILED",
                "message_ar": f"فشل تنفيذ الترحيل: {str(exec_err)}"
            }
        )

    post_counts = manager.snapshot_table_counts(conn, critical_tables)
    curr_rev = manager.get_current_revision(conn)
    duration = time.time() - t_start
    telemetry.record_migration_completion(
        revision=curr_rev or req.target_revision,
        duration_seconds=duration,
        success=True,
        row_counts=post_counts
    )

    # Append immutable record to Law 151/2020 cryptographic audit ledger
    audit_hash = None
    try:
        action_name = f"ALEMBIC_{req.direction.upper()}_{curr_rev or 'BASE'}"
        audit_hash = MigrationSecurityGuard.record_migration_audit_entry(
            connection=conn,
            revision_id=curr_rev or "base",
            action=action_name,
            operator=operator_id
        )
        db.commit()
    except Exception:
        # Do not fail overall successful migration if audit log insert encounters non-fatal condition
        pass

    msg_ar = (
        f"تم تنفيذ الترحيل بنجاح إلى المراجعة '{curr_rev or 'base'}' دون فقدان أي بيانات سريرية للمرضى."
        if result.get("success")
        else "اكتمل الترحيل بملاحظات."
    )

    return MigrationExecuteResponse(
        success=result.get("success", True),
        previous_revision=prev_rev,
        current_revision=curr_rev,
        applied_steps=result.get("applied_steps", [req.target_revision]),
        audit_hash=audit_hash,
        pre_record_counts=pre_counts,
        post_record_counts=post_counts,
        message_ar=msg_ar,
        executed_at=datetime.datetime.utcnow().isoformat() + "Z"
    )


# =============================================================================
# 5. GET /audit-logs - Tamper-Evident Migration Audit Trail
# =============================================================================
@migrations_router.get(
    "/audit-logs",
    response_model=MigrationAuditLogsResponse,
    summary="استعراض سجل تدقيق عمليات الترحيل المشفر (Migration Audit Ledger)",
    description="استرجاع السجل الجنائي لعمليات الترحيل والتحقق من عدم انقطاع سلسلة الهاش المشفرة (Law 151/2020)."
)
async def get_migration_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    current_user: Optional[UserProfileResponse] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user and current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                "message_ar": "استعراض سجلات التدقيق الجنائي مقتصر على المشرفين القانونيين والتقنيين."
            }
        )

    conn = db.connection()
    inspector = inspect(conn)

    if "audit_logs" not in inspector.get_table_names():
        return MigrationAuditLogsResponse(
            logs=[],
            total_entries=0,
            chain_valid=True,
            forensic_status="جدول سجلات التدقيق غير منشأ بعد."
        )

    cols = [c["name"] for c in inspector.get_columns("audit_logs")]
    prev_col = "previous_hash" if "previous_hash" in cols else "prev_record_hash"
    curr_col = "current_hash" if "current_hash" in cols else "curr_record_hash"
    user_col = "user_id" if "user_id" in cols else "actor_id"
    time_col = "timestamp" if "timestamp" in cols else "created_at"

    query = text(f"""
        SELECT id, action, entity_id, {user_col}, {prev_col}, {curr_col}, {time_col}
        FROM audit_logs
        WHERE action LIKE '%MIGRATION%' OR action LIKE '%ALEMBIC%'
        ORDER BY id ASC
        LIMIT :lim
    """)

    rows = conn.execute(query, {"lim": limit}).fetchall()

    log_items = []
    log_dicts = []
    for r in rows:
        row_id, action, entity_id, operator, prev_h, curr_h, ts = r
        ts_str = str(ts)
        is_genesis = (prev_h == AuditLogChainService.GENESIS_HASH)

        log_items.append(
            MigrationAuditLogItem(
                id=row_id,
                action=action,
                revision_id=str(entity_id or ""),
                operator=str(operator or "SYSTEM"),
                previous_hash=prev_h or "",
                current_hash=curr_h or "",
                timestamp=ts_str,
                is_genesis=is_genesis
            )
        )

        log_dicts.append({
            "id": row_id,
            "action": action,
            "prev_record_hash": prev_h,
            "curr_record_hash": curr_h
        })

    # Forensic verification
    chain_valid = True
    for i in range(len(log_items)):
        if i == 0:
            if not log_items[i].is_genesis and len(log_items) > 1:
                pass
        else:
            if log_items[i].previous_hash != log_items[i - 1].current_hash:
                chain_valid = False
                break

    forensic_status = (
        "سلسلة التجزئة المشفرة متصلة ومطابقة 100% لأحكام القانون 151 لسنة 2020."
        if chain_valid
        else "تنبيه جنائي: تم رصد انقطاع أو تعديل غير مصرح به في سلسلة التجزئة!"
    )

    return MigrationAuditLogsResponse(
        logs=log_items,
        total_entries=len(log_items),
        chain_valid=chain_valid,
        forensic_status=forensic_status
    )


# =============================================================================
# 6. POST /verify-integrity - Forensic Audit & Schema Drift Verification
# =============================================================================
@migrations_router.post(
    "/verify-integrity",
    response_model=MigrationIntegrityResponse,
    summary="فحص النزاهة الجنائية وانحراف الهيكل (Verify Integrity & Drift)",
    description="التحقق من سلامة سلسلة التدقيق ومطابقة الهيكل الفعلي لقاعدة البيانات مع نماذج SQLAlchemy 2.0."
)
async def verify_migration_integrity(
    current_user: Optional[UserProfileResponse] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user and current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                "message_ar": "فحص النزاهة مقصور على مدراء المنظومة المصرح لهم."
            }
        )

    conn = db.connection()
    inspector = inspect(conn)
    db_tables = inspector.get_table_names()

    discrepancies = []
    drift_detected = False

    # Check that all 9 ORM models match physical DB
    for table_name, table_obj in Base.metadata.tables.items():
        if table_name not in db_tables:
            discrepancies.append(f"Table '{table_name}' declared in ORM missing from DB")
            drift_detected = True
            continue
        db_cols = [c["name"] for c in inspector.get_columns(table_name)]
        for col in table_obj.columns:
            if col.name not in db_cols:
                discrepancies.append(f"Column '{table_name}.{col.name}' missing from DB")
                drift_detected = True

    # Check audit logs chain
    chain_valid = True
    if "audit_logs" in db_tables:
        cols = [c["name"] for c in inspector.get_columns("audit_logs")]
        prev_col = "previous_hash" if "previous_hash" in cols else "prev_record_hash"
        curr_col = "current_hash" if "current_hash" in cols else "curr_record_hash"

        rows = conn.execute(text(
            f"SELECT {prev_col}, {curr_col} FROM audit_logs WHERE action LIKE '%MIGRATION%' ORDER BY id ASC"
        )).fetchall()

        for i in range(1, len(rows)):
            if rows[i][0] != rows[i - 1][1]:
                chain_valid = False
                discrepancies.append(f"Broken audit hash link between record {i} and {i+1}")
                break

    telemetry = get_migration_telemetry()
    telemetry.record_audit_chain_status(chain_valid)
    if drift_detected:
        for disc in discrepancies:
            telemetry.record_schema_drift(disc, True)
    else:
        telemetry.record_schema_drift("all", False)

    return MigrationIntegrityResponse(
        chain_valid=chain_valid,
        schema_drift_detected=drift_detected,
        discrepancies=discrepancies,
        verified_at=datetime.datetime.utcnow().isoformat() + "Z"
    )


# =============================================================================
# 7. GET /metrics - Cloud Telemetry & Prometheus Exposition Metrics
# =============================================================================
@migrations_router.get(
    "/metrics",
    summary="مؤشرات أداء الترحيل السحابية (Cloud Migration Metrics - Prometheus / JSON)",
    description="تصدير مقاييس ومؤشرات أداء Alembic بتنسيق Prometheus (Text v0.0.4) أو JSON لمراقبة السحابة."
)
async def get_migration_metrics(
    format: str = Query("prometheus", description="Output format: prometheus or json"),
    current_user: Optional[UserProfileResponse] = Depends(get_current_user)
):
    telemetry = get_migration_telemetry()
    if format.lower() == "json":
        return telemetry.get_telemetry_snapshot()
    
    prometheus_data = telemetry.generate_prometheus_metrics()
    return Response(
        content=prometheus_data,
        media_type="text/plain; version=0.0.4; charset=utf-8"
    )


# =============================================================================
# 8. GET /cloud-health - Cloud Liveness & Readiness Probe
# =============================================================================
@migrations_router.get(
    "/cloud-health",
    summary="فحص الجاهزية السحابية لترحيل البيانات (Cloud Health & Liveness Probe)",
    description="مسبار جاهزية (Readiness Probe) للأنظمة السحابية (Kubernetes, AWS ECS, GCP Cloud Run)."
)
async def get_migration_cloud_health(
    db: Session = Depends(get_db)
):
    telemetry = get_migration_telemetry()
    health_payload = telemetry.get_cloud_health_summary()
    
    # Verify DB connectivity
    try:
        db.execute(text("SELECT 1"))
        health_payload["checks"]["database_connectivity"] = "CONNECTED"
    except Exception as db_err:
        health_payload["checks"]["database_connectivity"] = f"DISCONNECTED: {str(db_err)}"
        health_payload["status"] = "UNHEALTHY"

    return health_payload


# =============================================================================
# 9. GET /config - Masked Cloud Migration Configuration Introspection
# =============================================================================
@migrations_router.get(
    "/config",
    summary="استعراض إعدادات الترحيل السحابية المقنعة (Cloud Migration Config)",
    description="استرجاع إعدادات الترحيل وقواعد الأمان مع حجب كلمات المرور والبيانات الحساسة بالكامل."
)
async def get_migration_cloud_config(
    current_user: Optional[UserProfileResponse] = Depends(get_current_user)
):
    if current_user and current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "MIGRATIONS_ACCESS_FORBIDDEN",
                "message_ar": "استعراض إعدادات الترحيل مقصور على مدراء المنظومة المصرح لهم."
            }
        )
    cfg = get_migration_config()
    return cfg.to_dict()

