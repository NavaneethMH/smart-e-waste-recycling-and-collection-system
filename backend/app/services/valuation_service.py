from decimal import Decimal
from typing import Optional, Tuple
from sqlalchemy.orm import Session
from datetime import date
from backend.app.models.models import PricingRule, Item, AIAssessment, Valuation

# Default base rates (in INR) per category and condition for transparent valuation
DEFAULT_RATES = {
    ("phones", "good"): Decimal("1500.00"),
    ("phones", "mild"): Decimal("900.00"),
    ("phones", "damaged"): Decimal("400.00"),
    
    ("computers", "good"): Decimal("3500.00"),
    ("computers", "mild"): Decimal("2200.00"),
    ("computers", "damaged"): Decimal("1000.00"),
    
    ("tvs", "good"): Decimal("1800.00"),
    ("tvs", "mild"): Decimal("1100.00"),
    ("tvs", "damaged"): Decimal("500.00"),
    
    ("cables", "good"): Decimal("150.00"),
    ("cables", "mild"): Decimal("100.00"),
    ("cables", "damaged"): Decimal("50.00"),
    
    ("appliances", "good"): Decimal("800.00"),
    ("appliances", "mild"): Decimal("500.00"),
    ("appliances", "damaged"): Decimal("250.00"),
}

def seed_default_pricing_rules(db: Session):
    for (category, condition), rate in DEFAULT_RATES.items():
        existing = db.query(PricingRule).filter(
            PricingRule.item_category == category,
            PricingRule.condition == condition,
            PricingRule.is_active == True
        ).first()
        if not existing:
            rule = PricingRule(
                item_category=category,
                condition=condition,
                rate=rate,
                rate_unit="per_item",
                source_reference="Karnataka State Pollution Control Board & Market Baseline",
                effective_from=date.today(),
                is_active=True
            )
            db.add(rule)
    db.commit()

def calculate_provisional_valuation(
    db: Session,
    item: Item,
    assessment: AIAssessment
) -> Valuation:
    """
    Computes provisional transparent valuation based on predicted category,
    visible condition, and quantity.
    """
    rule = db.query(PricingRule).filter(
        PricingRule.item_category == assessment.predicted_category,
        PricingRule.condition == assessment.visible_condition,
        PricingRule.is_active == True
    ).first()

    base_rate = rule.rate if rule else DEFAULT_RATES.get(
        (assessment.predicted_category, assessment.visible_condition),
        Decimal("300.00")
    )

    quantity = Decimal(str(item.quantity or 1))
    provisional_total = base_rate * quantity

    valuation = Valuation(
        item_id=item.id,
        assessment_id=assessment.id,
        pricing_rule_id=rule.id if rule else None,
        provisional_amount=provisional_total,
        valuation_status="provisional",
        valuation_notes=(
            f"Provisional calculation based on {assessment.predicted_category} ({assessment.visible_condition}) "
            f"at rate {base_rate} per unit for {quantity} unit(s). Subject to physical inspection."
        )
    )
    db.add(valuation)
    db.commit()
    db.refresh(valuation)
    return valuation
