"""
Database migration script for Phase 2: Multi-Organization Marketplace Schema.
Additive and non-destructive:
- Creates `organizations`, `organization_employees`, `organization_pricing_rules`, and `marketplace_offers` tables if they don't exist.
- Adds `selected_organization_id` to `items` if missing.
- Adds `organization_id` to `collection_requests`, `inspections`, and `purchases` if missing.
- Compatible with SQLite and PostgreSQL.
"""
import sys
import os
from sqlalchemy import create_engine, inspect, text
from backend.app.core.config import settings

def apply_migrations(db_url: str = None):
    target_url = db_url or settings.DATABASE_URL
    print(f"Applying Phase 2 schema migrations to: {target_url}")
    engine = create_engine(target_url)

    with engine.connect() as conn:
        inspector = inspect(engine)
        existing_tables = inspector.get_table_names()
        print(f"Existing tables: {existing_tables}")

        # 1. Create organizations table if not exists
        if "organizations" not in existing_tables:
            print("Creating 'organizations' table...")
            conn.execute(text("""
                CREATE TABLE organizations (
                    id VARCHAR(36) PRIMARY KEY,
                    name VARCHAR(150) NOT NULL UNIQUE,
                    registration_number VARCHAR(100) NOT NULL UNIQUE,
                    contact_email VARCHAR(255) NOT NULL UNIQUE,
                    phone VARCHAR(20),
                    address TEXT,
                    verification_status VARCHAR(30) DEFAULT 'pending',
                    is_active BOOLEAN DEFAULT 1,
                    created_at TIMESTAMP,
                    updated_at TIMESTAMP
                )
            """))
            conn.commit()

        # 2. Create organization_employees table if not exists
        if "organization_employees" not in existing_tables:
            print("Creating 'organization_employees' table...")
            conn.execute(text("""
                CREATE TABLE organization_employees (
                    id VARCHAR(36) PRIMARY KEY,
                    organization_id VARCHAR(36) NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
                    user_id VARCHAR(36) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
                    employee_code VARCHAR(50),
                    designation VARCHAR(100),
                    is_active BOOLEAN DEFAULT 1,
                    created_at TIMESTAMP
                )
            """))
            conn.commit()

        # 3. Create organization_pricing_rules table if not exists
        if "organization_pricing_rules" not in existing_tables:
            print("Creating 'organization_pricing_rules' table...")
            conn.execute(text("""
                CREATE TABLE organization_pricing_rules (
                    id VARCHAR(36) PRIMARY KEY,
                    organization_id VARCHAR(36) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                    item_category VARCHAR(50) NOT NULL,
                    condition VARCHAR(30) NOT NULL,
                    base_rate NUMERIC(10, 2) NOT NULL,
                    rate_unit VARCHAR(20) DEFAULT 'per_item',
                    version INTEGER DEFAULT 1 NOT NULL,
                    margin_percentage NUMERIC(5, 2) DEFAULT 0.00 NOT NULL,
                    effective_from DATE NOT NULL,
                    effective_to DATE,
                    is_active BOOLEAN DEFAULT 1,
                    created_at TIMESTAMP,
                    CONSTRAINT uq_org_category_cond_ver UNIQUE (organization_id, item_category, condition, version)
                )
            """))
            conn.commit()

        # 4. Create marketplace_offers table if not exists
        if "marketplace_offers" not in existing_tables:
            print("Creating 'marketplace_offers' table...")
            conn.execute(text("""
                CREATE TABLE marketplace_offers (
                    id VARCHAR(36) PRIMARY KEY,
                    item_id VARCHAR(36) NOT NULL REFERENCES items(id) ON DELETE CASCADE,
                    organization_id VARCHAR(36) NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
                    pricing_rule_id VARCHAR(36) REFERENCES organization_pricing_rules(id) ON DELETE SET NULL,
                    pricing_rule_version INTEGER NOT NULL,
                    assessment_id VARCHAR(36) REFERENCES ai_assessments(id) ON DELETE SET NULL,
                    provisional_amount NUMERIC(10, 2) NOT NULL,
                    calculation_breakdown TEXT NOT NULL,
                    offer_status VARCHAR(30) DEFAULT 'issued',
                    created_at TIMESTAMP
                )
            """))
            conn.commit()

        # 5. Add nullable foreign keys to existing tables if missing
        # Refresh inspector to get current columns
        inspector = inspect(engine)

        item_cols = [c["name"] for c in inspector.get_columns("items")]
        if "selected_organization_id" not in item_cols:
            print("Adding 'selected_organization_id' column to 'items'...")
            conn.execute(text("ALTER TABLE items ADD COLUMN selected_organization_id VARCHAR(36) REFERENCES organizations(id) ON DELETE SET NULL"))
            conn.commit()

        req_cols = [c["name"] for c in inspector.get_columns("collection_requests")]
        if "organization_id" not in req_cols:
            print("Adding 'organization_id' column to 'collection_requests'...")
            conn.execute(text("ALTER TABLE collection_requests ADD COLUMN organization_id VARCHAR(36) REFERENCES organizations(id) ON DELETE SET NULL"))
            conn.commit()

        insp_cols = [c["name"] for c in inspector.get_columns("inspections")]
        if "organization_id" not in insp_cols:
            print("Adding 'organization_id' column to 'inspections'...")
            conn.execute(text("ALTER TABLE inspections ADD COLUMN organization_id VARCHAR(36) REFERENCES organizations(id) ON DELETE SET NULL"))
            conn.commit()

        purch_cols = [c["name"] for c in inspector.get_columns("purchases")]
        if "organization_id" not in purch_cols:
            print("Adding 'organization_id' column to 'purchases'...")
            conn.execute(text("ALTER TABLE purchases ADD COLUMN organization_id VARCHAR(36) REFERENCES organizations(id) ON DELETE SET NULL"))
            conn.commit()

        print("Phase 2 database migrations completed successfully.")

if __name__ == "__main__":
    db_target = sys.argv[1] if len(sys.argv) > 1 else None
    apply_migrations(db_target)
