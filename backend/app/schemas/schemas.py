from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime

class UserBase(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    role: str = "customer"

class UserCreate(UserBase):
    password: str = Field(min_length=6)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(UserBase):
    id: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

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
    id: str
    customer_id: str
    status: str
    submitted_at: datetime

    class Config:
        from_attributes = True

class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    timestamp: datetime
