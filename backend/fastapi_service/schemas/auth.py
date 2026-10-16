"""
Health Vibe AI - Authentication Schemas
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field

class UserRole(str, Enum):
    PATIENT = "patient"
    DOCTOR = "doctor"
    CLINIC_ADMIN = "clinic_admin"
    SUPER_ADMIN = "super_admin"
    SUPPORT = "support"

class UserRegisterRequest(BaseModel):
    email: str = Field(..., pattern=r"^[\w\.-]+@[\w\.-]+\.\w+$", description="البريد الإلكتروني للمستخدم")
    password: str = Field(..., min_length=8, description="كلمة المرور (8 محارف كحد أدنى)")
    full_name: str = Field(..., min_length=3, description="الاسم الكامل")
    phone: Optional[str] = Field(None, description="رقم الهاتف (اختياري)")
    role: UserRole = Field(default=UserRole.PATIENT, description="دور الحساب")
    clinic_id: Optional[str] = Field(None, description="معرف العيادة (للأطباء ومديري الفروع)")

    class Config:
        json_schema_extra = {
            "example": {
                "email": "doctor.tarek@nilechest.com",
                "password": "StrongPassword123!",
                "full_name": "د. طارق محمود",
                "phone": "+201012345678",
                "role": "doctor",
                "clinic_id": "clinic-nile-chest"
            }
        }

class UserLoginRequest(BaseModel):
    email: str = Field(..., pattern=r"^[\w\.-]+@[\w\.-]+\.\w+$", description="البريد الإلكتروني")
    password: str = Field(..., description="كلمة المرور")

    class Config:
        json_schema_extra = {
            "example": {
                "email": "doctor.tarek@nilechest.com",
                "password": "StrongPassword123!"
            }
        }

class TokenResponse(BaseModel):
    access_token: str = Field(..., description="رمز الوصول المشفر JWT Bearer")
    token_type: str = Field(default="bearer", description="نوع الرمز")
    expires_in_minutes: int = Field(default=1440, description="صلاحية الرمز بالدقائق")
    user: "UserProfileResponse" = Field(..., description="بيانات المستخدم الأساسية")

class UserProfileResponse(BaseModel):
    uid: str = Field(..., description="المعرف الرقمي الفريد للمستخدم")
    email: str = Field(..., description="البريد الإلكتروني")
    full_name: str = Field(..., description="الاسم الكامل")
    role: UserRole = Field(..., description="الدور المعتمد سريرياً")
    clinic_id: Optional[str] = Field(None, description="معرف العيادة المعتمد")
    is_verified_doctor: bool = Field(default=False, description="حالة اعتماد ترخيص مزاولة المهنة للأطباء")
    email_verified: bool = Field(default=True, description="حالة تأكيد البريد الإلكتروني")
