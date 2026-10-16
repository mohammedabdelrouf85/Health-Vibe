"""
Health Vibe AI - Authentication & Profile Router (OpenAPI / Swagger)
"""

from fastapi import APIRouter, HTTPException, status, Depends, Header
from typing import Optional
from ..schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    TokenResponse,
    UserProfileResponse
)
from ..core.security import (
    _USERS_DB,
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    revoke_token
)

router = APIRouter(prefix="/auth", tags=["1. المصادقة والجلسات (Authentication & Profile)"])

@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="تسجيل حساب جديد (Register New User)",
    description="إنشاء حساب جديد لمريض أو طبيب أو مسؤول عيادة مع إصدار فوري لرمز الوصول المشفر (JWT Bearer)."
)
async def register(payload: UserRegisterRequest):
    if payload.email in _USERS_DB:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "EMAIL_ALREADY_EXISTS",
                "message": "User with this email is already registered.",
                "messageAr": "البريد الإلكتروني مسجل بالفعل بالنظام، يرجى تسجيل الدخول."
            }
        )
    
    new_uid = f"user_{len(_USERS_DB) + 1}_{payload.role.value}"
    user_record = {
        "uid": new_uid,
        "email": payload.email,
        "password_hash": hash_password(payload.password),
        "full_name": payload.full_name,
        "role": payload.role,
        "clinic_id": payload.clinic_id,
        "is_verified_doctor": payload.role == payload.role.DOCTOR,
        "email_verified": True
    }
    _USERS_DB[payload.email] = user_record
    
    profile = UserProfileResponse(
        uid=user_record["uid"],
        email=user_record["email"],
        full_name=user_record["full_name"],
        role=user_record["role"],
        clinic_id=user_record["clinic_id"],
        is_verified_doctor=user_record["is_verified_doctor"],
        email_verified=user_record["email_verified"]
    )
    
    access_token = create_access_token({
        "sub": profile.email,
        "uid": profile.uid,
        "role": profile.role.value,
        "clinic_id": profile.clinic_id,
        "name": profile.full_name
    })
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in_minutes=1440,
        user=profile
    )

@router.post(
    "/login",
    response_model=TokenResponse,
    summary="تسجيل الدخول (Sign-in & Issue Token)",
    description="التحقق من بيانات الاعتماد وإصدار رمز الوصول المشفر Bearer JWT مع تحديد الصلاحيات السريرية والإدارية."
)
async def login(payload: UserLoginRequest):
    user_record = _USERS_DB.get(payload.email)
    if not user_record or not verify_password(payload.password, user_record["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_CREDENTIALS",
                "message": "Invalid email or password provided.",
                "messageAr": "البريد الإلكتروني أو كلمة المرور غير صحيحة."
            }
        )
    
    profile = UserProfileResponse(
        uid=user_record["uid"],
        email=user_record["email"],
        full_name=user_record["full_name"],
        role=user_record["role"],
        clinic_id=user_record["clinic_id"],
        is_verified_doctor=user_record["is_verified_doctor"],
        email_verified=user_record["email_verified"]
    )
    
    access_token = create_access_token({
        "sub": profile.email,
        "uid": profile.uid,
        "role": profile.role.value,
        "clinic_id": profile.clinic_id,
        "name": profile.full_name
    })
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in_minutes=1440,
        user=profile
    )

@router.get(
    "/profile",
    response_model=UserProfileResponse,
    summary="استعلام الملف التعريفي المعتمد (Get Authenticated Profile)",
    description="استرجاع بيانات الجلسة الحالية والصلاحيات المعتمدة سريرياً (Server-Authoritative Role)."
)
async def get_profile(current_user: UserProfileResponse = Depends(get_current_user)):
    return current_user

@router.post(
    "/logout",
    summary="تسجيل الخروج وإبطال الرمز (Revoke Session / Logout)",
    description="إنهاء جلسة المستخدم وإبطال رمز المصادقة الفوري وإضافته للقائمة المحظورة."
)
async def logout(
    current_user: UserProfileResponse = Depends(get_current_user),
    authorization: Optional[str] = Header(None)
):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1].strip()
        revoke_token(token)
        
    return {
        "success": True,
        "message": "Session terminated and token invalidated successfully.",
        "messageAr": "تم تسجيل الخروج بنجاح وإلغاء صلاحية الرمز الفوري."
    }
