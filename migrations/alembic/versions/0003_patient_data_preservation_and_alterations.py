"""Patient Data Preservation, Zero-Loss Alterations & Protocol Extension Migration

Revision ID: 0003_patient_preservation
Revises: 0002_security_rls
Create Date: 2026-10-17 22:50:00

Features:
- Non-destructive schema evolution: adds columns with backward-compatible defaults.
- Guarantees zero patient data loss through non-blocking batch alteration operations.
- Enhances patient profile with verification flags and zero-PHI cryptographic hashes.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0003_patient_preservation'
down_revision: Union[str, None] = '0002_security_rls'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Non-destructive extension to PATIENTS table
    # Adding blood_group_verified and national_id_hash without modifying existing patient rows
    with op.batch_alter_table('patients', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('blood_group_verified', sa.Boolean(), server_default='0', nullable=False)
        )
        batch_op.add_column(
            sa.Column('national_id_hash', sa.String(length=64), nullable=True)
        )
        batch_op.create_index('idx_patients_nid_hash', ['national_id_hash'])

    # 2. Non-destructive extension to ASSESSMENTS table
    with op.batch_alter_table('assessments', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('triage_protocol_version', sa.String(length=32), server_default='v2.4-egypt', nullable=False)
        )
        batch_op.create_index('idx_assessments_protocol', ['triage_protocol_version'])

    # 3. Non-destructive extension to AUDIT_LOGS table
    with op.batch_alter_table('audit_logs', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('client_ip_hash', sa.String(length=64), nullable=True)
        )


def downgrade() -> None:
    with op.batch_alter_table('audit_logs', schema=None) as batch_op:
        batch_op.drop_column('client_ip_hash')

    with op.batch_alter_table('assessments', schema=None) as batch_op:
        batch_op.drop_index('idx_assessments_protocol')
        batch_op.drop_column('triage_protocol_version')

    with op.batch_alter_table('patients', schema=None) as batch_op:
        batch_op.drop_index('idx_patients_nid_hash')
        batch_op.drop_column('national_id_hash')
        batch_op.drop_column('blood_group_verified')
