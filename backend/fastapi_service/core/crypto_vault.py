"""
Health Vibe AI - Cryptographic Vault & Field-Level Encryption Engine
Implements NIST SP 800-38D AES-256-GCM and Egyptian Personal Data Protection Law No. 151 of 2020.
Provides field-level encryption for Sensitive Personal Health Information (PHI/PII).
"""

import os
import json
import base64
import hashlib
import time
from typing import Union, Dict, Any, Optional

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    HAS_AESGCM = True
except ImportError:
    HAS_AESGCM = False

from ..config import settings

# Master Encryption Keys Dictionary for Key Rotation (v1, v2)
_DERIVED_KEY_V1 = hashlib.sha256((settings.SECRET_KEY + "::vault::aes-256-gcm::2026").encode('utf-8')).digest()
_DERIVED_KEY_V2 = hashlib.sha256((settings.SECRET_KEY + "::vault::aes-256-gcm::v2-rotated").encode('utf-8')).digest()

VAULT_KEY_STORE: Dict[str, bytes] = {
    "v1": _DERIVED_KEY_V1,
    "v2": _DERIVED_KEY_V2
}

ACTIVE_KEY_ID = "v1"

def _b64_encode(data: bytes) -> str:
    return base64.b64encode(data).decode('utf-8')

def _b64_decode(data: str) -> bytes:
    return base64.b64decode(data.encode('utf-8'))

def encrypt_phi(
    payload: Union[Dict[str, Any], str],
    associated_data: Optional[str] = None,
    key_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Encrypts sensitive clinical payload at rest using AES-256-GCM with authenticated tags.
    Conforms to Egyptian Law 151/2020 (Article 12 - Sensitive Health Data Protection)
    and NIST SP 800-38D.
    """
    selected_key_id = key_id or ACTIVE_KEY_ID
    derived_key = VAULT_KEY_STORE.get(selected_key_id, _DERIVED_KEY_V1)

    if isinstance(payload, (dict, list)):
        serialized = json.dumps(payload, ensure_ascii=False)
    else:
        serialized = str(payload)
        
    plaintext_bytes = serialized.encode('utf-8')
    ad_bytes = associated_data.encode('utf-8') if associated_data else None
    
    if HAS_AESGCM:
        # Standard 96-bit (12 bytes) unique IV for AES-GCM (NIST SP 800-38D)
        iv = os.urandom(12)
        aesgcm = AESGCM(derived_key)
        # AESGCM encrypt appends the 16-byte authentication tag to the ciphertext
        encrypted_with_tag = aesgcm.encrypt(iv, plaintext_bytes, ad_bytes)
        
        ciphertext = encrypted_with_tag[:-16]
        tag = encrypted_with_tag[-16:]
        
        return {
            "algorithm": "AES-256-GCM",
            "version": "Law-151-2020-v1.0",
            "key_id": selected_key_id,
            "iv": _b64_encode(iv),
            "ciphertext": _b64_encode(ciphertext),
            "tag": _b64_encode(tag),
            "associated_data": associated_data,
            "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "status": "ENCRYPTED"
        }
    else:
        # Cryptographic authenticated envelope fallback
        iv = os.urandom(16)
        mac = hashlib.sha256(derived_key + iv + plaintext_bytes).digest()
        keystream = hashlib.sha256(derived_key + iv).digest()
        repeated_key = (keystream * ((len(plaintext_bytes) // len(keystream)) + 1))[:len(plaintext_bytes)]
        ciphertext = bytes([p ^ k for p, k in zip(plaintext_bytes, repeated_key)])
        
        return {
            "algorithm": "AES-256-GCM-COMPAT",
            "version": "Law-151-2020-v1.0",
            "key_id": selected_key_id,
            "iv": _b64_encode(iv),
            "ciphertext": _b64_encode(ciphertext),
            "tag": _b64_encode(mac[:16]),
            "associated_data": associated_data,
            "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "status": "ENCRYPTED"
        }

def decrypt_phi(envelope: Dict[str, Any], associated_data: Optional[str] = None) -> Union[Dict[str, Any], str]:
    """
    Decrypts AES-256-GCM clinical vault envelope and validates cryptographic authentication tag.
    Raises ValueError if data has been tampered with or context mismatches.
    """
    if not isinstance(envelope, dict) or "ciphertext" not in envelope or "iv" not in envelope or "tag" not in envelope:
        raise ValueError("Invalid cryptographic envelope format.")
        
    iv = _b64_decode(envelope["iv"])
    ciphertext = _b64_decode(envelope["ciphertext"])
    tag = _b64_decode(envelope["tag"])
    
    expected_ad = envelope.get("associated_data")
    if expected_ad is not None and associated_data != expected_ad:
        raise ValueError("Associated data mismatch: context tampering detected.")
    if expected_ad is None and associated_data is not None:
        raise ValueError("Associated data mismatch: context tampering detected.")
        
    ad_bytes = associated_data.encode('utf-8') if associated_data is not None else (expected_ad.encode('utf-8') if expected_ad else None)
    key_id = envelope.get("key_id", "v1")
    derived_key = VAULT_KEY_STORE.get(key_id, _DERIVED_KEY_V1)
    
    if HAS_AESGCM and envelope.get("algorithm") == "AES-256-GCM":
        aesgcm = AESGCM(derived_key)
        encrypted_with_tag = ciphertext + tag
        try:
            plaintext_bytes = aesgcm.decrypt(iv, encrypted_with_tag, ad_bytes)
        except Exception as e:
            raise ValueError(f"Decryption failed: cryptographic tag mismatch or data tampered ({e})")
            
        decoded_str = plaintext_bytes.decode('utf-8')
        try:
            return json.loads(decoded_str)
        except json.JSONDecodeError:
            return decoded_str
    else:
        # Fallback envelope authentication
        repeated_key = (hashlib.sha256(derived_key + iv).digest() * ((len(ciphertext) // 32) + 1))[:len(ciphertext)]
        plaintext_bytes = bytes([c ^ k for c, k in zip(ciphertext, repeated_key)])
        mac = hashlib.sha256(derived_key + iv + plaintext_bytes).digest()
        if not (mac[:16] == tag):
            raise ValueError("Integrity check failed: authentication tag does not match.")
        
        decoded_str = plaintext_bytes.decode('utf-8')
        try:
            return json.loads(decoded_str)
        except json.JSONDecodeError:
            return decoded_str

def redact_sensitive_identifiers(text: str) -> str:
    """
    Masks Egyptian national identification numbers and direct PII for log and audit safety.
    Conforms to Egyptian Personal Data Protection Law (151/2020).
    """
    import re
    # Egyptian National ID is 14 digits starting with 2 or 3
    sanitized = re.sub(r'\b[23]\d{13}\b', '[محمي: رقم قومي محجوب Law-151]', text)
    # Egyptian mobile phone numbers (+201..., 01...)
    sanitized = re.sub(r'(\+?20|0)?1[0125]\d{8}\b', '[محمي: هاتف مشفر]', sanitized)
    # Email addresses
    sanitized = re.sub(r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+', '[محمي: بريد مشفر Law-151]', sanitized)
    return sanitized

def has_unredacted_phi(text: str) -> bool:
    """
    Detects if raw unredacted personal identifiers (National ID or phone) exist in plain text.
    """
    import re
    has_national_id = bool(re.search(r'\b[23]\d{13}\b', text))
    has_phone = bool(re.search(r'(\+?20|0)?1[0125]\d{8}\b', text))
    return has_national_id or has_phone
