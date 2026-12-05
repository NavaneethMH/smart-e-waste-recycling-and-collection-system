from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from typing import Optional, List, Literal
from datetime import datetime

UserRole = Literal["customer", "collector", "partner", "admin", "org_admin"]
# Must match ml/inference.py CATEGORY_LABELS: offers are matched on the AI-predicted category.
ItemCategory = Literal["phones", "computers", "tvs", "cables", "appliances"]
RateUnit = Literal["per_item", "per_kg"]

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

class RegisterResponse(UserResponse):
    """New customer plus a session token, so sign-up needs only one human check."""
    access_token: str
    token_type: str = "bearer"

class ItemBase(BaseModel):
    item_category: str
    item_name: str
    brand: Optional[str] = None
    model: Optional[str] = None
    description: Optional[str] = None
    weight: Optional[float] = None
    quantity: int = 1

class ItemCreate(ItemBase):
    # "" = customer did not declare a category; the assessment then forces manual review.
    item_category: ItemCategory | Literal[""]
    weight: Optional[float] = Field(default=None, gt=0)
    quantity: int = Field(default=1, ge=1, le=1000)

class ItemResponse(ItemBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    customer_id: str
    status: str
    selected_organization_id: Optional[str] = None
    submitted_at: datetime
    # Filled in by the item list so the progress bar can show Paid and Recycled
    payment_status: Optional[str] = None
    handover_status: Optional[str] = None

class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    timestamp: datetime

class ReferenceValuationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str
    provisional_amount: float
    valuation_status: str
    source_reference: Optional[str] = "Karnataka SPCB & Municipal Reference Baseline"
    valuation_notes: Optional[str] = None

class AIAssessmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    predicted_category: str
    visible_condition: str
    confidence_score: float
    manual_review_required: bool
    review_notes: Optional[str] = None

class UploadAndAssessResponse(BaseModel):
    success: bool
    validation_outcome: str
    message: str
    assessment: Optional[AIAssessmentResponse] = None
    reference_valuation: Optional[ReferenceValuationResponse] = None
    valuation: Optional[ReferenceValuationResponse] = None  # Backward-compatibility alias
    marketplace_offers: List['CustomerMarketplaceOfferResponse'] = []
    rejection_reasons: Optional[List[str]] = None

# ==================== Phase 2 Marketplace Schemas ====================

class OrganizationRegister(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    registration_number: str = Field(min_length=3, max_length=100)
    contact_email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None
    admin_full_name: str = Field(min_length=2, max_length=120)
    admin_password: str = Field(min_length=8)

    @field_validator("admin_password")
    @classmethod
    def validate_password_byte_length(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password byte length cannot exceed 72 bytes.")
        return v

class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    registration_number: str
    contact_email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None
    verification_status: str
    is_active: bool
    created_at: datetime

class OrganizationRegisterResponse(OrganizationResponse):
    """New organisation plus a session token for its admin account."""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class OrganizationVerificationUpdate(BaseModel):
    verification_status: Literal["pending", "verified", "suspended", "inactive"]

class OrganizationEmployeeCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = None
    password: str = Field(min_length=8)
    employee_code: Optional[str] = None
    designation: Optional[str] = "Collector"

    @field_validator("password")
    @classmethod
    def validate_password_byte_length(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password byte length cannot exceed 72 bytes.")
        return v

class OrganizationEmployeeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    organization_id: str
    user_id: str
    employee_code: Optional[str] = None
    designation: Optional[str] = None
    is_active: bool
    created_at: datetime
    user: Optional[UserResponse] = None

class OrganizationPricingRuleCreate(BaseModel):
    item_category: ItemCategory
    condition: Literal["good", "mild", "damaged"]
    base_rate: float = Field(gt=0)
    rate_unit: RateUnit = "per_item"
    margin_percentage: float = Field(default=0.00, ge=0)
    effective_from: Optional[str] = None  # YYYY-MM-DD, defaults to today

class OrganizationPricingRuleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    organization_id: str
    item_category: str
    condition: str
    base_rate: float
    rate_unit: str
    version: int
    margin_percentage: float
    effective_from: datetime | str
    effective_to: Optional[datetime | str] = None
    is_active: bool
    created_at: datetime

class CustomerMarketplaceOfferResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str
    organization_id: str
    organization_name: Optional[str] = None
    organization_verification_status: Optional[str] = "verified"
    provisional_amount: float
    offer_status: str
    created_at: datetime
    is_conditional_estimate: bool = False
    manual_review_required: bool = False
    inspection_notice: str = "Provisional commercial offer subject to physical inspection and mutual customer agreement."

class MarketplaceOfferResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str
    organization_id: str
    pricing_rule_id: Optional[str] = None
    pricing_rule_version: int
    assessment_id: Optional[str] = None
    provisional_amount: float
    calculation_breakdown: str
    offer_status: str
    created_at: datetime
    organization_name: Optional[str] = None
    # Context for the organization's own dashboard (filled by GET /organizations/offers)
    item_name: Optional[str] = None
    item_category: Optional[str] = None
    item_status: Optional[str] = None
    rate_unit: Optional[str] = None
    collection_request_id: Optional[str] = None
    collection_status: Optional[str] = None
    pickup_address: Optional[str] = None
    collector_id: Optional[str] = None
    collector_name: Optional[str] = None
    final_offer_amount: Optional[float] = None

class OfferSelectionRequest(BaseModel):
    offer_id: str

class CollectorAssignmentRequest(BaseModel):
    collection_request_id: str
    collector_user_id: str

PaymentMethod = Literal["upi", "bank_transfer", "cash"]

class MarkPaymentPaidRequest(BaseModel):
    payment_method: PaymentMethod = "bank_transfer"
    # UPI / bank reference, so the customer can match the payment; not needed for cash
    transaction_reference: Optional[str] = Field(default=None, max_length=100)
