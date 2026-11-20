from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from typing import Optional, List, Literal
from datetime import datetime

UserRole = Literal["customer", "collector", "partner", "admin"]

class UserBase(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = None

class UserCreate(UserBase):
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def validate_password_byte_length(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password byte length cannot exceed 72 bytes.")
        return v

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    role: UserRole
    is_active: bool
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ItemBase(BaseModel):
    item_category: str
    item_name: str
    brand: Optional[str] = None
    model: Optional[str] = None
    description: Optional[str] = None
    weight: Optional[float] = None
    quantity: int = 1

class ItemCreate(ItemBase):
    pass

class ItemResponse(ItemBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    customer_id: str
    status: str
    submitted_at: datetime

class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    timestamp: datetime
