"""
Health Vibe AI - Security & Authentication Engine
JWT Bearer token verification, Zero-Trust RBAC, and Tenant Isolation Guards.
"""

import hashlib
import hmac
import base64
import json
import time
from typing import Optional, List, Dict, Any
from fastapi import Header, HTTPException, status, Depends
from ..config import settings
from ..schemas.auth import UserRole, UserProfileResponse

# In-memory mock database of registered users for the FastAPI service
_USERS_DB: Dict[str, Dict[str, Any]] = {
    "doctor.tarek@nilechest.com": {
        "uid": "doc_tarek_101",
        "email": "doctor.tarek@nilechest.com",
        "password_hash": hashlib.sha256("StrongPassword123!".encode()).hexdigest(),
        "full_name": "د. طارق محمود",
        "role": UserRole.DOCTOR,
        "clinic_id": "clinic-nile-chest",
        "is_verified_doctor": True,
        "email_verified": True
    },
    "patient.ahmed@example.com": {
        "uid": "pat_ahmed_202",
        "email": "patient.ahmed@example.com",
        "password_hash": hashlib.sha256("PatientPass123!".encode()).hexdigest(),
        "full_name": "أحمد محمود سالم",
        "role": UserRole.PATIENT,
        "clinic_id": "clinic-nile-chest",
        "is_verified_doctor": False,
        "email_verified": True
    },
    "admin@nilechest.com": {
        "uid": "admin_nile_001",
        "email": "admin@nilechest.com",
        "password_hash": hashlib.sha256("AdminSecret2026!".encode()).hexdigest(),
        "full_name": "أ. مروان خالد (مدير العيادة)",
        "role": UserRole.CLINIC_ADMIN,
        "clinic_id": "clinic-nile-chest",
        "is_verified_doctor": False,
        "email_verified": True
    }
}

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return hmac.compare_digest(hash_password(plain_password), hashed_password)

def _base64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode('utf-8').rstrip('=')

def _base64url_decode(data: str) -> bytes:
    padding = '=' * (4 - (len(data) % 4)) if len(data) % 4 != 0 else ''
    return base64.urlsafe_b64decode((data + padding).encode('utf-8'))

def create_access_token(data: dict, expires_delta_seconds: Optional[int] = None) -> str:
    """Creates a cryptographic JWT token (HS256) without native binary dependencies"""
    header = {"alg": "HS256", "typ": "JWT"}
    payload = data.copy()
    
    expire_time = int(time.time()) + (expires_delta_seconds or (settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60))
    payload_iat = payload.get("iat", int(time.time()))
    payload.update({"exp": expire_time, "iat": payload_iat})
    
    header_b64 = _base64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))
    payload_b64 = _base64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))
    
    signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
    signature = hmac.new(settings.SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
    sig_b64 = _base64url_encode(signature)
    
    return f"{header_b64}.{payload_b64}.{sig_b64}"

# In-memory blacklist for revoked JWT tokens (e.g., on logout or security invalidation)
_REVOKED_TOKENS = set()

def revoke_token(token: str) -> None:
    """Adds a token to the in-memory revocation blacklist"""
    _REVOKED_TOKENS.add(token.strip())

def is_token_revoked(token: str) -> bool:
    """Checks if a token has been revoked"""
    return token.strip() in _REVOKED_TOKENS

def decode_access_token(token: str) -> dict:
    """Verifies and decodes a cryptographic JWT token"""
    if is_token_revoked(token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "REVOKED_TOKEN",
                "message": "Token has been revoked or invalidated.",
                "messageAr": "تم إلغاء صلاحية هذا الرمز أو تسجيل الخروج مسبقاً."
            },
            headers={"WWW-Authenticate": "Bearer"}
        )

    try:
        parts = token.split('.')
        if len(parts) != 3:
            raise ValueError("Invalid JWT format")
        
        header_b64, payload_b64, sig_b64 = parts
        header = json.loads(_base64url_decode(header_b64).decode('utf-8'))
        if header.get("alg") != "HS256":
            raise ValueError("Algorithm confusion attack detected: only HS256 is supported")
        if header.get("typ") != "JWT":
            raise ValueError("Invalid JWT token type")

        signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
        
        expected_sig = _base64url_encode(
            hmac.new(settings.SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
        )
        
        if not hmac.compare_digest(sig_b64, expected_sig):
            raise ValueError("Signature verification failed")
            
        payload = json.loads(_base64url_decode(payload_b64).decode('utf-8'))
        
        if payload.get("exp") and time.time() > payload["exp"]:
            raise ValueError("Token has expired")
            
        if payload.get("iat") and payload["iat"] > time.time() + 300:
            raise ValueError("Token issued in the future (clock drift violation)")
            
        return payload
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "UNAUTHORIZED",
                "message": "Invalid or expired JWT token.",
                "messageAr": "رمز المصادقة غير صالح أو انتهت صلاحيته."
            },
            headers={"WWW-Authenticate": "Bearer"}
        )

async def get_current_user(authorization: Optional[str] = Header(None)) -> UserProfileResponse:
    """FastAPI Dependency: Authenticates Bearer Token and retrieves current user profile"""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "AUTH_REQUIRED",
                "message": "Bearer authentication token is missing.",
                "messageAr": "يلزم تسجيل الدخول واستخدام رمز المصادقة Bearer."
            },
            headers={"WWW-Authenticate": "Bearer"}
        )
    
    token = authorization.split(" ")[1].strip()
    payload = decode_access_token(token)
    
    user_email = payload.get("sub") or payload.get("email")
    if not user_email or user_email not in _USERS_DB:
        # Fallback to token payload claims if user exists in dynamic session
        return UserProfileResponse(
            uid=payload.get("uid") or payload.get("sub") or "temp_uid",
            email=user_email or "unknown@healthvibe.ai",
            full_name=payload.get("full_name") or payload.get("name") or "User",
            role=payload.get("role", UserRole.PATIENT),
            clinic_id=payload.get("clinic_id"),
            is_verified_doctor=payload.get("is_verified_doctor", False),
            email_verified=payload.get("email_verified", True)
        )
    
    raw = _USERS_DB[user_email]
    return UserProfileResponse(
        uid=raw["uid"],
        email=raw["email"],
        full_name=raw["full_name"],
        role=raw["role"],
        clinic_id=raw["clinic_id"],
        is_verified_doctor=raw["is_verified_doctor"],
        email_verified=raw["email_verified"]
    )

def get_optional_current_user(authorization: Optional[str] = None) -> Optional[UserProfileResponse]:
    """Extracts user profile if a valid Bearer token is present, otherwise returns None without throwing 401."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        token = authorization.split(" ")[1].strip()
        payload = decode_access_token(token)
        user_email = payload.get("sub") or payload.get("email")
        if user_email in _USERS_DB:
            raw = _USERS_DB[user_email]
            return UserProfileResponse(
                uid=raw["uid"],
                email=raw["email"],
                full_name=raw["full_name"],
                role=raw["role"],
                clinic_id=raw["clinic_id"],
                is_verified_doctor=raw.get("is_verified_doctor", False),
                email_verified=raw.get("email_verified", True)
            )
        return UserProfileResponse(
            uid=payload.get("uid") or payload.get("sub") or "temp_uid",
            email=user_email or "unknown@healthvibe.ai",
            full_name=payload.get("full_name") or payload.get("name") or "User",
            role=payload.get("role", UserRole.PATIENT),
            clinic_id=payload.get("clinic_id"),
            is_verified_doctor=payload.get("is_verified_doctor", False),
            email_verified=payload.get("email_verified", True)
        )
    except Exception:
        return None


def require_roles(*allowed_roles: UserRole):
    """Factory dependency: Enforces Server-Authoritative RBAC permissions"""
    async def role_checker(current_user: UserProfileResponse = Depends(get_current_user)) -> UserProfileResponse:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "FORBIDDEN_ROLE",
                    "message": f"Action requires one of roles: {[r.value for r in allowed_roles]}",
                    "messageAr": "عفواً، لا تملك الصلاحية السريرية أو الإدارية لتنفيذ هذا الإجراء."
                }
            )
        return current_user
    return role_checker

def verify_clinic_tenant_access(current_user: UserProfileResponse, target_clinic_id: Optional[str]) -> bool:
    """Enforces strict multi-tenant boundary checks across clinics"""
    if not target_clinic_id:
        return True
    
    if current_user.role == UserRole.SUPER_ADMIN:
        return True
    
    if current_user.role in [UserRole.DOCTOR, UserRole.CLINIC_ADMIN]:
        if current_user.clinic_id != target_clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "CROSS_TENANT_BREACH",
                    "message": f"Access denied. User clinic '{current_user.clinic_id}' cannot access clinic '{target_clinic_id}'.",
                    "messageAr": "محاولة وصول مرفوضة: لا يمكن الوصول لبيانات عيادة أخرى (خرق عزل المستأجرين)."
                }
            )
    return True

def verify_patient_sandbox(current_user: UserProfileResponse, requested_patient_id: str, case_clinic_id: Optional[str] = None) -> bool:
    """
    Enforces Patient Sandbox isolation.
    - If user is PATIENT: Can only access their own records (uid == requested_patient_id).
    - If user is DOCTOR/CLINIC_ADMIN: Can access if they share the same clinic tenant.
    - Otherwise raises 403 Forbidden.
    """
    if current_user.role == UserRole.SUPER_ADMIN:
        return True

    if current_user.role == UserRole.PATIENT:
        if current_user.uid != requested_patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "PATIENT_SANDBOX_VIOLATION",
                    "message": f"Access denied. Patient '{current_user.uid}' cannot access records of patient '{requested_patient_id}'.",
                    "messageAr": "عفواً، ساندبوكس المرضى يحظر الوصول لبيانات مريض آخر."
                }
            )
        return True

    if current_user.role in [UserRole.DOCTOR, UserRole.CLINIC_ADMIN]:
        if case_clinic_id and current_user.clinic_id != case_clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "CROSS_TENANT_BREACH",
                    "message": f"Doctor from '{current_user.clinic_id}' cannot access case in '{case_clinic_id}'.",
                    "messageAr": "محاولة وصول مرفوضة: الطبيب لا ينتمي لعيادة الحالة."
                }
            )
        return True

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={"code": "UNAUTHORIZED_ACCESS", "message": "Access denied by isolation policy."}
    )
