"""
Health Vibe AI - Database Security, Vault Encryption & Isolation Service
Compliance: Egyptian Personal Data Protection Law No. 151 of 2020 & HIPAA Safe Harbor
Features:
  - AES-256-GCM Authenticated Encryption with Associated Data (AEAD) for PHI vaults
  - Cryptographic Hash-Chained Audit Ledger verification (Tamper-evident logs)
  - Key rotation and envelope encryption metadata management
  - Multi-tenant session context injection for Row-Level Security (RLS)
"""

import os
import json
import base64
import hashlib
from typing import Dict, Any, Optional, List, Tuple
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives import hashes


class TamperDetectedException(Exception):
    """Raised when an encrypted vault or cryptographic audit record fails integrity verification."""
    pass


class VaultEncryptionService:
    """
    Production-grade AES-256-GCM Field-Level Encryption Service.
    Enforces HIPAA Safe Harbor and Egyptian Law 151/2020 by securing sensitive
    vault fields (phi_vault, encrypted_national_id_vault) with AEAD authentication tags.
    """

    DEFAULT_KEY_ID = "hv-primary-2026"
    HKDF_SALT = b"HealthVibe-PHI-Vault-Salt-2026-v1"
    HKDF_INFO = b"HealthVibe-Database-Field-Encryption"

    def __init__(self, master_secret: Optional[str] = None, keys: Optional[Dict[str, bytes]] = None):
        """
        Initialize the vault service with a master key or dictionary of active/retired keys.
        """
        self._keys: Dict[str, bytes] = {}
        self.active_key_id = self.DEFAULT_KEY_ID

        if keys:
            self._keys = keys
            if self.DEFAULT_KEY_ID not in self._keys:
                self.active_key_id = next(iter(self._keys))
        else:
            raw_secret = master_secret or os.getenv("HEALTHVIBE_VAULT_MASTER_KEY", "healthvibe-production-secure-vault-master-key-2026-fallback")
            derived_key = self._derive_key(raw_secret.encode("utf-8"))
            self._keys[self.DEFAULT_KEY_ID] = derived_key

    def _derive_key(self, secret: bytes) -> bytes:
        """Derive a 256-bit (32 bytes) symmetric key using HKDF-SHA256."""
        hkdf = HKDF(
            algorithm=hashes.SHA256(),
            length=32,
            salt=self.HKDF_SALT,
            info=self.HKDF_INFO,
        )
        return hkdf.derive(secret)

    def register_key(self, key_id: str, secret_or_bytes: Any, make_active: bool = False):
        """Register a key for rotation or historical decryption."""
        if isinstance(secret_or_bytes, str):
            derived = self._derive_key(secret_or_bytes.encode("utf-8"))
        else:
            derived = secret_or_bytes
        self._keys[key_id] = derived
        if make_active:
            self.active_key_id = key_id

    def encrypt_vault(
        self,
        payload: Any,
        key_id: Optional[str] = None,
        associated_data: Optional[bytes] = None
    ) -> Dict[str, Any]:
        """
        Encrypts a payload (dict, str, int, list) into an AES-256-GCM envelope.
        Returns a JSON-serializable dictionary containing ciphertext, IV, auth tag, and metadata.
        """
        target_kid = key_id or self.active_key_id
        if target_kid not in self._keys:
            raise ValueError(f"Key ID '{target_kid}' is not registered in the Vault service.")

        key = self._keys[target_kid]
        aesgcm = AESGCM(key)

        # 96-bit (12 bytes) standard nonce for AES-GCM
        nonce = os.urandom(12)

        # Serialize payload to canonical JSON bytes
        plaintext_bytes = json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8")

        # In cryptography.AESGCM, the returned ciphertext has the 16-byte tag appended at the end
        raw_ciphertext = aesgcm.encrypt(nonce, plaintext_bytes, associated_data)
        ciphertext = raw_ciphertext[:-16]
        tag = raw_ciphertext[-16:]

        return {
            "alg": "AES-256-GCM",
            "v": 1,
            "kid": target_kid,
            "iv": base64.b64encode(nonce).decode("ascii"),
            "tag": base64.b64encode(tag).decode("ascii"),
            "ciphertext": base64.b64encode(ciphertext).decode("ascii")
        }

    def decrypt_vault(
        self,
        envelope: Dict[str, Any],
        associated_data: Optional[bytes] = None
    ) -> Any:
        """
        Decrypts an AES-256-GCM envelope and verifies AEAD authentication.
        Raises TamperDetectedException if ciphertext, IV, or tag have been modified.
        """
        if not isinstance(envelope, dict):
            raise ValueError("Invalid vault envelope: Expected a dictionary.")

        kid = envelope.get("kid", self.DEFAULT_KEY_ID)
        if kid not in self._keys:
            raise ValueError(f"Unknown Key ID '{kid}'. Cannot decrypt vault.")

        key = self._keys[kid]
        aesgcm = AESGCM(key)

        try:
            nonce = base64.b64decode(envelope["iv"])
            tag = base64.b64decode(envelope["tag"])
            ciphertext = base64.b64decode(envelope["ciphertext"])
            combined = ciphertext + tag
        except (KeyError, ValueError) as err:
            raise ValueError(f"Malformed vault envelope: {err}")

        try:
            decrypted_bytes = aesgcm.decrypt(nonce, combined, associated_data)
            return json.loads(decrypted_bytes.decode("utf-8"))
        except Exception as e:
            raise TamperDetectedException(
                "Vault AEAD integrity check failed. The data or tag has been tampered with or corrupted."
            ) from e


class AuditLogChainService:
    """
    Cryptographic verification service for the immutable audit log ledger.
    Guarantees forensic non-repudiation as mandated by Egyptian Law 151/2020 Article 12.
    """

    GENESIS_HASH = "GENESIS_RECORD_000000000000000000000000000000000000000000000000"

    @classmethod
    def calculate_record_hash(
        cls,
        prev_record_hash: str,
        clinic_id: Optional[str],
        action: str,
        entity_name: str,
        entity_id: str,
        user_id: Optional[str],
        timestamp_str: str,
        details_json: Optional[Dict[str, Any]] = None
    ) -> str:
        """
        Computes SHA-256 hash connecting the current audit log to its predecessor.
        """
        details_serialized = json.dumps(details_json or {}, sort_keys=True, ensure_ascii=False)
        payload = (
            f"{prev_record_hash}"
            f"{clinic_id or 'GLOBAL_TENANT'}"
            f"{action}"
            f"{entity_name}"
            f"{entity_id}"
            f"{user_id or 'SYSTEM_OR_ANONYMOUS'}"
            f"{timestamp_str}"
            f"{details_serialized}"
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    @classmethod
    def verify_chain_integrity(cls, records: List[Dict[str, Any]]) -> Tuple[bool, Optional[str]]:
        """
        Verifies the cryptographic continuity of a list of audit records ordered chronologically.
        Returns (True, None) if unbroken, or (False, error_reason) if tampered.
        """
        if not records:
            return True, None

        expected_prev = cls.GENESIS_HASH

        for idx, rec in enumerate(records):
            actual_prev = rec.get("prev_record_hash")
            if actual_prev != expected_prev:
                return False, f"Broken chain at record index {idx} (ID: {rec.get('id')}): expected prev_hash '{expected_prev}', found '{actual_prev}'."

            computed_curr = cls.calculate_record_hash(
                prev_record_hash=actual_prev,
                clinic_id=str(rec.get("clinic_id")) if rec.get("clinic_id") else None,
                action=rec.get("action", ""),
                entity_name=rec.get("entity_name", ""),
                entity_id=str(rec.get("entity_id", "")),
                user_id=str(rec.get("user_id")) if rec.get("user_id") else None,
                timestamp_str=str(rec.get("timestamp")),
                details_json=rec.get("details_json")
            )

            actual_curr = rec.get("curr_record_hash")
            if computed_curr != actual_curr:
                return False, f"Hash mismatch at record index {idx} (ID: {rec.get('id')}): expected '{computed_curr}', found '{actual_curr}'. Record content has been modified."

            expected_prev = actual_curr

        return True, None


def set_tenant_session_context(
    db_session: Any,
    clinic_id: Optional[str] = None,
    user_id: Optional[str] = None,
    user_role: Optional[str] = None,
    is_public_verification: bool = False
):
    """
    Sets PostgreSQL session configuration variables for Row-Level Security (RLS) enforcement.
    Safely executes SET LOCAL when supported, or records context in session.info for non-PG environments.
    """
    bind = getattr(db_session, "bind", None)
    dialect_name = bind.dialect.name if bind else "unknown"

    # Store in session.info for ORM-level access and SQLite testing
    db_session.info["current_clinic_id"] = clinic_id
    db_session.info["current_user_id"] = user_id
    db_session.info["current_user_role"] = user_role
    db_session.info["is_public_verification"] = is_public_verification

    if dialect_name == "postgresql":
        from sqlalchemy import text
        c_id = clinic_id or ""
        u_id = user_id or ""
        u_role = user_role or ""
        pub_v = "true" if is_public_verification else "false"

        db_session.execute(text("SET LOCAL app.current_clinic_id = :cid"), {"cid": c_id})
        db_session.execute(text("SET LOCAL app.current_user_id = :uid"), {"uid": u_id})
        db_session.execute(text("SET LOCAL app.current_user_role = :urole"), {"urole": u_role})
        db_session.execute(text("SET LOCAL app.is_public_verification = :pub"), {"pub": pub_v})


# Singleton default vault encryption service instance
default_vault_service = VaultEncryptionService()
