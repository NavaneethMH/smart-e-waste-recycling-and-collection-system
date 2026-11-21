import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Text, Numeric, Integer, BigInteger,
    Boolean, DateTime, Date, ForeignKey, UniqueConstraint, Index
)
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

def generate_uuid():
    return str(uuid.uuid4())

def utc_now():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), nullable=True)
    password_hash = Column(Text, nullable=False)
    role = Column(String(30), nullable=False, default="customer")  # customer, collector, partner, admin
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    items = relationship("Item", back_populates="customer", cascade="all, delete-orphan", foreign_keys="Item.customer_id")
    collector_profile = relationship("CollectorProfile", back_populates="user", uselist=False)
    collection_requests = relationship("CollectionRequest", back_populates="customer", foreign_keys="CollectionRequest.customer_id")
    org_membership = relationship("OrganizationEmployee", back_populates="user", uselist=False)


class CollectorProfile(Base):
    __tablename__ = "collector_profiles"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    registration_status = Column(String(50), default="active")
    service_area = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    user = relationship("User", back_populates="collector_profile")


class Partner(Base):
    __tablename__ = "partners"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    partner_name = Column(String(150), nullable=False)
    partner_type = Column(String(50), nullable=False)  # recycler, refurbisher
    address = Column(Text, nullable=True)
    contact_person = Column(String(120), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(255), unique=True, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    handovers = relationship("HandoverRecord", back_populates="partner")


class Item(Base):
    __tablename__ = "items"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    customer_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    item_category = Column(String(50), nullable=False)  # phones, computers, tvs, cables, appliances
    item_name = Column(String(120), nullable=False)
    brand = Column(String(80), nullable=True)
    model = Column(String(80), nullable=True)
    description = Column(Text, nullable=True)
    weight = Column(Numeric(10, 2), nullable=True)
    quantity = Column(Integer, default=1)
    status = Column(String(50), default="submitted")  # submitted, assessed, collection_scheduled, inspected, completed, rejected
    selected_organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True)
    submitted_at = Column(DateTime(timezone=True), default=utc_now)

    customer = relationship("User", back_populates="items", foreign_keys=[customer_id])
    selected_organization = relationship("Organization", foreign_keys=[selected_organization_id])
    images = relationship("ItemImage", back_populates="item", cascade="all, delete-orphan")
    assessments = relationship("AIAssessment", back_populates="item", cascade="all, delete-orphan")
    valuations = relationship("Valuation", back_populates="item", cascade="all, delete-orphan")
    marketplace_offers = relationship("MarketplaceOffer", back_populates="item", cascade="all, delete-orphan")
    collection_requests = relationship("CollectionRequest", back_populates="item")
    inspections = relationship("Inspection", back_populates="item")
    purchase = relationship("Purchase", back_populates="item", uselist=False)
    handovers = relationship("HandoverRecord", back_populates="item")


class ItemImage(Base):
    __tablename__ = "item_images"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    storage_key = Column(Text, nullable=False)
    view_type = Column(String(30), nullable=False, default="front")  # front, rear, side, closeup
    mime_type = Column(String(50), default="image/jpeg")
    file_size = Column(BigInteger, nullable=True)
    uploaded_at = Column(DateTime(timezone=True), default=utc_now)

    item = relationship("Item", back_populates="images")


class AIAssessment(Base):
    __tablename__ = "ai_assessments"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    predicted_category = Column(String(50), nullable=False)
    visible_condition = Column(String(30), nullable=False)  # good, mild, damaged
    confidence_score = Column(Numeric(5, 4), nullable=False)
    manual_review_required = Column(Boolean, default=False)
    review_notes = Column(Text, nullable=True)
    assessed_at = Column(DateTime(timezone=True), default=utc_now)

    item = relationship("Item", back_populates="assessments")


class PricingRule(Base):
    __tablename__ = "pricing_rules"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_category = Column(String(50), nullable=False)
    condition = Column(String(30), nullable=False)  # good, mild, damaged
    rate = Column(Numeric(10, 2), nullable=False)
    rate_unit = Column(String(20), default="per_item")  # per_item, per_kg
    source_reference = Column(Text, nullable=True)
    effective_from = Column(Date, nullable=False)
    effective_to = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True)


class Valuation(Base):
    __tablename__ = "valuations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    assessment_id = Column(String(36), ForeignKey("ai_assessments.id", ondelete="SET NULL"), nullable=True)
    pricing_rule_id = Column(String(36), ForeignKey("pricing_rules.id", ondelete="SET NULL"), nullable=True)
    provisional_amount = Column(Numeric(10, 2), nullable=False)
    final_offer_amount = Column(Numeric(10, 2), nullable=True)
    valuation_status = Column(String(30), default="provisional")  # provisional, accepted, revised, finalized, rejected
    valuation_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    item = relationship("Item", back_populates="valuations")


class CollectionRequest(Base):
    __tablename__ = "collection_requests"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    customer_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    collector_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    pickup_address = Column(Text, nullable=False)
    latitude = Column(Numeric(9, 6), nullable=True)
    longitude = Column(Numeric(9, 6), nullable=True)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True)
    requested_at = Column(DateTime(timezone=True), default=utc_now)
    scheduled_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(30), default="requested")  # requested, assigned, in_transit, arrived, completed, cancelled

    item = relationship("Item", back_populates="collection_requests")
    customer = relationship("User", back_populates="collection_requests", foreign_keys=[customer_id])
    collector = relationship("User", foreign_keys=[collector_id])
    organization = relationship("Organization", foreign_keys=[organization_id])


class Inspection(Base):
    __tablename__ = "inspections"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    inspector_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True)
    inspection_findings = Column(Text, nullable=True)
    inspected_condition = Column(String(30), nullable=False)  # good, mild, damaged
    inspected_weight = Column(Numeric(10, 2), nullable=True)
    inspected_at = Column(DateTime(timezone=True), default=utc_now)

    item = relationship("Item", back_populates="inspections")
    inspector = relationship("User", foreign_keys=[inspector_id])
    organization = relationship("Organization", foreign_keys=[organization_id])


class Purchase(Base):
    __tablename__ = "purchases"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), unique=True, nullable=False)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True)
    agreed_amount = Column(Numeric(10, 2), nullable=False)
    customer_approval_status = Column(String(30), default="pending")  # pending, approved, declined
    purchase_status = Column(String(30), default="initiated")  # initiated, completed, cancelled
    completed_at = Column(DateTime(timezone=True), nullable=True)

    item = relationship("Item", back_populates="purchase")
    organization = relationship("Organization", foreign_keys=[organization_id])
    payments = relationship("Payment", back_populates="purchase")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    purchase_id = Column(String(36), ForeignKey("purchases.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    payment_method = Column(String(50), default="bank_transfer")  # upi, bank_transfer, cash
    payment_status = Column(String(30), default="pending")  # pending, completed, failed
    transaction_reference = Column(String(100), nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)

    purchase = relationship("Purchase", back_populates="payments")


class HandoverRecord(Base):
    __tablename__ = "handover_records"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    partner_id = Column(String(36), ForeignKey("partners.id", ondelete="CASCADE"), nullable=False)
    collector_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    handover_notes = Column(Text, nullable=True)
    transfer_status = Column(String(30), default="in_transfer")  # in_transfer, received, verified
    handed_over_at = Column(DateTime(timezone=True), default=utc_now)
    received_at = Column(DateTime(timezone=True), nullable=True)

    item = relationship("Item", back_populates="handovers")
    partner = relationship("Partner", back_populates="handovers")


class CollectorIncentive(Base):
    __tablename__ = "collector_incentives"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    collector_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    collection_request_id = Column(String(36), ForeignKey("collection_requests.id", ondelete="CASCADE"), nullable=False)
    incentive_amount = Column(Numeric(10, 2), nullable=False)
    incentive_status = Column(String(30), default="pending")  # pending, approved, paid
    recorded_at = Column(DateTime(timezone=True), default=utc_now)


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(150), unique=True, index=True, nullable=False)
    registration_number = Column(String(100), unique=True, index=True, nullable=False)
    contact_email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), nullable=True)
    address = Column(Text, nullable=True)
    verification_status = Column(String(30), default="pending")  # pending, verified, suspended, inactive
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    employees = relationship("OrganizationEmployee", back_populates="organization", cascade="all, delete-orphan")
    pricing_rules = relationship("OrganizationPricingRule", back_populates="organization", cascade="all, delete-orphan")
    offers = relationship("MarketplaceOffer", back_populates="organization")


class OrganizationEmployee(Base):
    __tablename__ = "organization_employees"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    employee_code = Column(String(50), nullable=True)
    designation = Column(String(100), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    organization = relationship("Organization", back_populates="employees")
    user = relationship("User", back_populates="org_membership")


class OrganizationPricingRule(Base):
    __tablename__ = "organization_pricing_rules"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False)
    item_category = Column(String(50), nullable=False)
    condition = Column(String(30), nullable=False)  # good, mild, damaged
    base_rate = Column(Numeric(10, 2), nullable=False)
    rate_unit = Column(String(20), default="per_item")  # per_item, per_kg
    version = Column(Integer, default=1, nullable=False)
    margin_percentage = Column(Numeric(5, 2), default=0.00, nullable=False)
    effective_from = Column(Date, nullable=False)
    effective_to = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    organization = relationship("Organization", back_populates="pricing_rules")

    __table_args__ = (
        UniqueConstraint("organization_id", "item_category", "condition", "version", name="uq_org_category_cond_ver"),
    )


class MarketplaceOffer(Base):
    __tablename__ = "marketplace_offers"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    item_id = Column(String(36), ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False)
    pricing_rule_id = Column(String(36), ForeignKey("organization_pricing_rules.id", ondelete="SET NULL"), nullable=True)
    pricing_rule_version = Column(Integer, nullable=False)
    assessment_id = Column(String(36), ForeignKey("ai_assessments.id", ondelete="SET NULL"), nullable=True)
    provisional_amount = Column(Numeric(10, 2), nullable=False)
    calculation_breakdown = Column(Text, nullable=False)  # JSON-encoded lineage string
    offer_status = Column(String(30), default="issued")  # issued, selected, expired, withdrawn, rejected
    created_at = Column(DateTime(timezone=True), default=utc_now)

    item = relationship("Item", back_populates="marketplace_offers")
    organization = relationship("Organization", back_populates="offers")
    pricing_rule = relationship("OrganizationPricingRule", foreign_keys=[pricing_rule_id])
    assessment = relationship("AIAssessment", foreign_keys=[assessment_id])

    __table_args__ = (
        Index(
            "uq_active_offer_per_item_org",
            "item_id",
            "organization_id",
            unique=True,
            sqlite_where=(offer_status == "issued"),
            postgresql_where=(offer_status == "issued")
        ),
    )
