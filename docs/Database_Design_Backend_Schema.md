# Smart E-Waste Recycling and Collection System

## Document 07 -- Database Design and Backend Schema

**Project:** Smart E-Waste Recycling and Collection System\
**Course:** BCS586 -- Mini Project\
**Batch:** 2027_CSE_23\
**Institution:** K. S. Institute of Technology\
**Guide:** Mr. Prashanth H S

------------------------------------------------------------------------

## 1. Purpose

This document proposes the database structure and backend data model for
the Smart E-Waste Recycling and Collection System. It identifies the
main entities, their relationships, important fields, and the records
required to support customer submissions, image analysis, provisional
valuation, collection, inspection, purchase, payment/incentive status,
and transfer to authorized recycling or refurbishment partners.

The project documents require database-backed records but do not provide
a complete database schema. Therefore, the schema below is a **proposed
implementation design**, based on the workflows and data items described
in the synopsis and Zeroth Review.

## 2. Database Technology

**Selected database:** PostgreSQL

The synopsis lists MySQL as a database option. The team has selected
PostgreSQL for implementation. This is a project technology decision,
not a database requirement mandated by the synopsis.

## 3. Database Design Objectives

The database should:

1.  Maintain customer, collector, and partner information.
2.  Store e-waste item submissions and their image references.
3.  Record AI predictions for category and visible condition.
4.  Store provisional estimates separately from inspected final offers.
5.  Maintain pricing rules and the references used to generate
    estimates.
6.  Track customer decisions, collection requests, pickup coordination,
    and inspection.
7.  Record purchase, payment, and collector incentive status.
8.  Maintain digital handover and receiving-partner records.
9.  Support traceability and project evaluation.

## 4. Entity Overview

  -----------------------------------------------------------------------
  Entity / Table                      Purpose
  ----------------------------------- -----------------------------------
  `users`                             Stores account information and user
                                      role.

  `collector_profiles`                Stores collector-specific
                                      information.

  `partners`                          Stores authorized
                                      recycling/refurbishment partner
                                      information.

  `items`                             Stores the e-waste item submission
                                      and item details.

  `item_images`                       Stores metadata and references for
                                      multi-angle photographs.

  `ai_assessments`                    Stores category and
                                      visible-condition predictions.

  `pricing_rules`                     Stores configured valuation rules
                                      and their effective details.

  `valuations`                        Stores provisional estimates and
                                      final inspected offers.

  `collection_requests`               Stores customer collection requests
                                      and pickup coordination.

  `inspections`                       Stores physical inspection
                                      outcomes.

  `purchases`                         Stores purchase completion and
                                      agreed value.

  `payments`                          Stores payment status and related
                                      transaction records.

  `handover_records`                  Stores transfer and
                                      receiving-partner details.

  `collector_incentives`              Stores incentive records and status
                                      for collectors.
  -----------------------------------------------------------------------

This is a normalized starting schema. Some entities may be combined or
extended after the team finalizes the application workflows.

## 5. Entity Relationship Diagram

``` mermaid
erDiagram
    USERS ||--o{ ITEMS : submits
    USERS ||--o| COLLECTOR_PROFILES : has
    USERS ||--o{ COLLECTION_REQUESTS : requests
    ITEMS ||--o{ ITEM_IMAGES : contains
    ITEMS ||--o{ AI_ASSESSMENTS : receives
    ITEMS ||--o{ VALUATIONS : has
    PRICING_RULES ||--o{ VALUATIONS : informs
    ITEMS ||--o{ COLLECTION_REQUESTS : collected_through
    USERS ||--o{ COLLECTION_REQUESTS : assigned_collector
    ITEMS ||--o{ INSPECTIONS : inspected
    ITEMS ||--o| PURCHASES : purchased
    PURCHASES ||--o{ PAYMENTS : has
    ITEMS ||--o{ HANDOVER_RECORDS : transferred
    PARTNERS ||--o{ HANDOVER_RECORDS : receives
    USERS ||--o{ COLLECTOR_INCENTIVES : earns
    COLLECTION_REQUESTS ||--o{ COLLECTOR_INCENTIVES : generates

    USERS {
        uuid id PK
        varchar full_name
        varchar email UK
        varchar phone
        varchar password_hash
        varchar role
        timestamptz created_at
        timestamptz updated_at
    }

    COLLECTOR_PROFILES {
        uuid id PK
        uuid user_id FK
        varchar registration_status
        text service_area
        timestamptz created_at
    }

    PARTNERS {
        uuid id PK
        varchar partner_name
        varchar partner_type
        text address
        varchar contact_person
        varchar phone
        varchar email
        boolean is_active
    }

    ITEMS {
        uuid id PK
        uuid customer_id FK
        varchar item_category
        varchar item_name
        varchar brand
        varchar model
        text description
        numeric weight
        integer quantity
        varchar status
        timestamptz submitted_at
    }

    ITEM_IMAGES {
        uuid id PK
        uuid item_id FK
        text storage_key
        varchar view_type
        varchar mime_type
        bigint file_size
        timestamptz uploaded_at
    }

    AI_ASSESSMENTS {
        uuid id PK
        uuid item_id FK
        varchar predicted_category
        varchar visible_condition
        numeric confidence_score
        boolean manual_review_required
        text review_notes
        timestamptz assessed_at
    }

    PRICING_RULES {
        uuid id PK
        varchar item_category
        varchar condition
        numeric rate
        varchar rate_unit
        text source_reference
        date effective_from
        date effective_to
        boolean is_active
    }

    VALUATIONS {
        uuid id PK
        uuid item_id FK
        uuid assessment_id FK
        uuid pricing_rule_id FK
        numeric provisional_amount
        numeric final_offer_amount
        varchar valuation_status
        text valuation_notes
        timestamptz created_at
    }

    COLLECTION_REQUESTS {
        uuid id PK
        uuid item_id FK
        uuid customer_id FK
        uuid collector_id FK
        text pickup_address
        numeric latitude
        numeric longitude
        timestamptz requested_at
        timestamptz scheduled_at
        varchar status
    }

    INSPECTIONS {
        uuid id PK
        uuid item_id FK
        uuid inspector_id FK
        text inspection_findings
        varchar inspected_condition
        numeric inspected_weight
        timestamptz inspected_at
    }

    PURCHASES {
        uuid id PK
        uuid item_id FK
        numeric agreed_amount
        varchar customer_approval_status
        varchar purchase_status
        timestamptz completed_at
    }

    PAYMENTS {
        uuid id PK
        uuid purchase_id FK
        numeric amount
        varchar payment_method
        varchar payment_status
        varchar transaction_reference
        timestamptz paid_at
    }

    HANDOVER_RECORDS {
        uuid id PK
        uuid item_id FK
        uuid partner_id FK
        uuid collector_id FK
        text handover_notes
        varchar transfer_status
        timestamptz handed_over_at
        timestamptz received_at
    }

    COLLECTOR_INCENTIVES {
        uuid id PK
        uuid collector_id FK
        uuid collection_request_id FK
        numeric incentive_amount
        varchar incentive_status
        timestamptz recorded_at
    }
```

## 6. Table Definitions

The field definitions below are a proposed starting point. Exact
validation rules, required/optional fields, and status values must be
confirmed by the development team.

### 6.1 `users`

Stores account details for application users.

  -----------------------------------------------------------------------
  Field             Type              Constraints       Description
  ----------------- ----------------- ----------------- -----------------
  `id`              UUID              Primary key       Unique user
                                                        identifier.

  `full_name`       VARCHAR(120)      NOT NULL          User's name.

  `email`           VARCHAR(255)      UNIQUE, NOT NULL  Login email.

  `phone`           VARCHAR(20)       Optional          Contact number.

  `password_hash`   TEXT              NOT NULL          Hashed password;
                                                        never store
                                                        plaintext
                                                        passwords.

  `role`            VARCHAR(30)       NOT NULL          Customer,
                                                        collector,
                                                        partner, or
                                                        administrator
                                                        role as
                                                        implemented.

  `created_at`      TIMESTAMPTZ       NOT NULL          Account creation
                                                        time.

  `updated_at`      TIMESTAMPTZ       NOT NULL          Last update time.
  -----------------------------------------------------------------------

### 6.2 `collector_profiles`

Stores collector-specific information linked to a user account.

  -----------------------------------------------------------------------------
  Field                   Type              Constraints       Description
  ----------------------- ----------------- ----------------- -----------------
  `id`                    UUID              Primary key       Profile
                                                              identifier.

  `user_id`               UUID              FK to `users.id`, Collector
                                            UNIQUE            account.

  `registration_status`   VARCHAR(30)       NOT NULL          Registration or
                                                              approval status.

  `service_area`          TEXT              Optional          Area served by
                                                              the collector.

  `created_at`            TIMESTAMPTZ       NOT NULL          Profile creation
                                                              time.
  -----------------------------------------------------------------------------

### 6.3 `partners`

Stores authorized recycling and refurbishment partner details.

  ------------------------------------------------------------------------
  Field              Type              Constraints       Description
  ------------------ ----------------- ----------------- -----------------
  `id`               UUID              Primary key       Partner
                                                         identifier.

  `partner_name`     VARCHAR(180)      NOT NULL          Organization
                                                         name.

  `partner_type`     VARCHAR(30)       NOT NULL          Recycling or
                                                         refurbishment.

  `address`          TEXT              Optional          Partner address.

  `contact_person`   VARCHAR(120)      Optional          Contact person.

  `phone`            VARCHAR(20)       Optional          Contact number.

  `email`            VARCHAR(255)      Optional          Contact email.

  `is_active`        BOOLEAN           NOT NULL, default Whether the
                                       TRUE              partner is active
                                                         in the
                                                         application.
  ------------------------------------------------------------------------

### 6.4 `items`

Stores each customer-submitted e-waste item.

  ----------------------------------------------------------------------------
  Field             Type              Constraints       Description
  ----------------- ----------------- ----------------- ----------------------
  `id`              UUID              Primary key       Unique item
                                                        identifier.

  `customer_id`     UUID              FK to `users.id`, Customer who submitted
                                      NOT NULL          the item.

  `item_category`   VARCHAR(80)       Optional          Category entered by
                                                        the user or confirmed
                                                        by the workflow.

  `item_name`       VARCHAR(150)      Optional          Item name.

  `brand`           VARCHAR(100)      Optional          Brand, if known.

  `model`           VARCHAR(120)      Optional          Model/specification,
                                                        if known.

  `description`     TEXT              Optional          Additional item
                                                        details.

  `weight`          NUMERIC(10,3)     Optional          Weight where relevant.

  `quantity`        INTEGER           Optional          Quantity where
                                                        relevant.

  `status`          VARCHAR(40)       NOT NULL          Current
                                                        submission/workflow
                                                        status.

  `submitted_at`    TIMESTAMPTZ       NOT NULL          Submission time.
  ----------------------------------------------------------------------------

The project documents identify user-provided model/specifications and
weight or quantity where relevant as possible valuation inputs.

### 6.5 `item_images`

Stores metadata for photographs associated with an item. The image
binary itself may be stored in local or object storage; the database
stores its reference.

  -----------------------------------------------------------------------
  Field             Type              Constraints       Description
  ----------------- ----------------- ----------------- -----------------
  `id`              UUID              Primary key       Image identifier.

  `item_id`         UUID              FK to `items.id`, Associated item.
                                      NOT NULL          

  `storage_key`     TEXT              NOT NULL          Storage path or
                                                        object key.

  `view_type`       VARCHAR(50)       Optional          Whole-device,
                                                        front, back,
                                                        side, close-up,
                                                        or other view.

  `mime_type`       VARCHAR(100)      Optional          Image media type.

  `file_size`       BIGINT            Optional          File size in
                                                        bytes.

  `uploaded_at`     TIMESTAMPTZ       NOT NULL          Upload time.
  -----------------------------------------------------------------------

### 6.6 `ai_assessments`

Stores image-analysis results. It separates model output from the
original item submission.

  --------------------------------------------------------------------------------
  Field                      Type              Constraints       Description
  -------------------------- ----------------- ----------------- -----------------
  `id`                       UUID              Primary key       Assessment
                                                                 identifier.

  `item_id`                  UUID              FK to `items.id`, Item assessed.
                                               NOT NULL          

  `predicted_category`       VARCHAR(80)       Optional          Predicted e-waste
                                                                 category.

  `visible_condition`        VARCHAR(40)       Optional          Predicted visible
                                                                 condition.

  `confidence_score`         NUMERIC(6,5)      Optional          Model confidence,
                                                                 if available.

  `manual_review_required`   BOOLEAN           NOT NULL, default Indicates whether
                                               FALSE             review is
                                                                 required.

  `review_notes`             TEXT              Optional          Manual-review
                                                                 notes.

  `assessed_at`              TIMESTAMPTZ       NOT NULL          Assessment time.
  --------------------------------------------------------------------------------

The selected visible-condition rubric for the project is:

-   **Good:** Little or no visible external damage.
-   **Mild:** Minor scratches, dents, cracks, or visible wear.
-   **Damaged:** Major visible damage, broken components, or severe
    deformation.

These labels describe visible physical condition only; they do not
confirm whether the device functions.

### 6.7 `pricing_rules`

Stores configured rates or rules used by the valuation engine.

  --------------------------------------------------------------------------
  Field                Type              Constraints       Description
  -------------------- ----------------- ----------------- -----------------
  `id`                 UUID              Primary key       Pricing-rule
                                                           identifier.

  `item_category`      VARCHAR(80)       NOT NULL          Applicable item
                                                           category.

  `condition`          VARCHAR(40)       Optional          Applicable
                                                           visible
                                                           condition.

  `rate`               NUMERIC(12,2)     NOT NULL          Configured rate.

  `rate_unit`          VARCHAR(30)       NOT NULL          Unit used by the
                                                           rule, to be
                                                           defined by the
                                                           team.

  `source_reference`   TEXT              Optional          Market or partner
                                                           pricing
                                                           reference.

  `effective_from`     DATE              Optional          Start date of the
                                                           rule.

  `effective_to`       DATE              Optional          End date of the
                                                           rule.

  `is_active`          BOOLEAN           NOT NULL, default Whether the rule
                                         TRUE              is currently
                                                           active.
  --------------------------------------------------------------------------

**Important:** The project synopsis does not identify a fixed dataset or
validated pricing source. The team must select and verify pricing
references before using them for valuation evaluation. The database must
not imply that an unverified rate is a guaranteed purchase price.

### 6.8 `valuations`

Stores provisional and final valuation information separately.

  ----------------------------------------------------------------------------------
  Field                  Type              Constraints            Description
  ---------------------- ----------------- ---------------------- ------------------
  `id`                   UUID              Primary key            Valuation
                                                                  identifier.

  `item_id`              UUID              FK to `items.id`, NOT  Valued item.
                                           NULL                   

  `assessment_id`        UUID              FK to                  AI assessment
                                           `ai_assessments.id`,   used.
                                           Optional               

  `pricing_rule_id`      UUID              FK to                  Pricing rule used.
                                           `pricing_rules.id`,    
                                           Optional               

  `provisional_amount`   NUMERIC(12,2)     Optional               Image/data-based
                                                                  estimate.

  `final_offer_amount`   NUMERIC(12,2)     Optional               Offer after
                                                                  physical
                                                                  inspection.

  `valuation_status`     VARCHAR(40)       NOT NULL               Draft,
                                                                  provisional,
                                                                  inspected, final,
                                                                  or other defined
                                                                  state.

  `valuation_notes`      TEXT              Optional               Explanation or
                                                                  review notes.

  `created_at`           TIMESTAMPTZ       NOT NULL               Valuation creation
                                                                  time.
  ----------------------------------------------------------------------------------

A provisional estimate must not be stored or displayed as a confirmed
final offer. The final offer must be based on physical inspection and
customer approval.

### 6.9 `collection_requests`

Stores pickup and collection coordination details.

  ------------------------------------------------------------------------
  Field              Type              Constraints       Description
  ------------------ ----------------- ----------------- -----------------
  `id`               UUID              Primary key       Collection
                                                         request
                                                         identifier.

  `item_id`          UUID              FK to `items.id`, Item to be
                                       NOT NULL          collected.

  `customer_id`      UUID              FK to `users.id`, Customer
                                       NOT NULL          requesting
                                                         collection.

  `collector_id`     UUID              FK to `users.id`, Collector
                                       Optional          assigned or
                                                         associated with
                                                         request.

  `pickup_address`   TEXT              NOT NULL          Pickup location.

  `latitude`         NUMERIC(10,7)     Optional          Latitude, if
                                                         location is
                                                         captured.

  `longitude`        NUMERIC(10,7)     Optional          Longitude, if
                                                         location is
                                                         captured.

  `requested_at`     TIMESTAMPTZ       NOT NULL          Request creation
                                                         time.

  `scheduled_at`     TIMESTAMPTZ       Optional          Scheduled pickup
                                                         time.

  `status`           VARCHAR(40)       NOT NULL          Collection
                                                         workflow status.
  ------------------------------------------------------------------------

### 6.10 `inspections`

Stores physical inspection findings.

  -----------------------------------------------------------------------------
  Field                   Type              Constraints       Description
  ----------------------- ----------------- ----------------- -----------------
  `id`                    UUID              Primary key       Inspection
                                                              identifier.

  `item_id`               UUID              FK to `items.id`, Inspected item.
                                            NOT NULL          

  `inspector_id`          UUID              FK to `users.id`, User who recorded
                                            Optional          the inspection.

  `inspection_findings`   TEXT              Optional          Physical
                                                              inspection
                                                              observations.

  `inspected_condition`   VARCHAR(40)       Optional          Condition
                                                              determined during
                                                              inspection.

  `inspected_weight`      NUMERIC(10,3)     Optional          Weight where
                                                              relevant.

  `inspected_at`          TIMESTAMPTZ       NOT NULL          Inspection time.
  -----------------------------------------------------------------------------

### 6.11 `purchases`

Stores the purchase decision and agreed value.

  ----------------------------------------------------------------------------------
  Field                        Type              Constraints       Description
  ---------------------------- ----------------- ----------------- -----------------
  `id`                         UUID              Primary key       Purchase
                                                                   identifier.

  `item_id`                    UUID              FK to `items.id`, Item associated
                                                 UNIQUE            with the
                                                                   purchase.

  `agreed_amount`              NUMERIC(12,2)     NOT NULL          Final agreed
                                                                   purchase value.

  `customer_approval_status`   VARCHAR(30)       NOT NULL          Pending,
                                                                   approved, or
                                                                   declined.

  `purchase_status`            VARCHAR(30)       NOT NULL          Pending or
                                                                   completed state.

  `completed_at`               TIMESTAMPTZ       Optional          Purchase
                                                                   completion time.
  ----------------------------------------------------------------------------------

The purchase should only be marked completed after physical inspection
and customer approval of the final offer.

### 6.12 `payments`

Stores payment status associated with a purchase.

  -------------------------------------------------------------------------------
  Field                     Type              Constraints       Description
  ------------------------- ----------------- ----------------- -----------------
  `id`                      UUID              Primary key       Payment record
                                                                identifier.

  `purchase_id`             UUID              FK to             Associated
                                              `purchases.id`,   purchase.
                                              NOT NULL          

  `amount`                  NUMERIC(12,2)     NOT NULL          Payment amount.

  `payment_method`          VARCHAR(40)       Optional          Method used, if
                                                                applicable.

  `payment_status`          VARCHAR(30)       NOT NULL          Pending,
                                                                completed,
                                                                failed, or other
                                                                defined status.

  `transaction_reference`   VARCHAR(180)      Optional          Payment
                                                                reference.

  `paid_at`                 TIMESTAMPTZ       Optional          Payment
                                                                completion time.
  -------------------------------------------------------------------------------

The exact payment provider and payment method are not specified in the
source documents.

### 6.13 `handover_records`

Stores transfer details and the receiving partner.

  -------------------------------------------------------------------------
  Field               Type              Constraints       Description
  ------------------- ----------------- ----------------- -----------------
  `id`                UUID              Primary key       Handover
                                                          identifier.

  `item_id`           UUID              FK to `items.id`, Transferred item.
                                        NOT NULL          

  `partner_id`        UUID              FK to             Receiving
                                        `partners.id`,    partner.
                                        NOT NULL          

  `collector_id`      UUID              FK to `users.id`, Collector
                                        Optional          involved in the
                                                          handover.

  `handover_notes`    TEXT              Optional          Handover details.

  `transfer_status`   VARCHAR(40)       NOT NULL          Pending, handed
                                                          over, received,
                                                          or other defined
                                                          status.

  `handed_over_at`    TIMESTAMPTZ       Optional          Handover time.

  `received_at`       TIMESTAMPTZ       Optional          Receiving
                                                          confirmation
                                                          time.
  -------------------------------------------------------------------------

### 6.14 `collector_incentives`

Stores collector incentive records.

  -----------------------------------------------------------------------------------------
  Field                     Type              Constraints                 Description
  ------------------------- ----------------- --------------------------- -----------------
  `id`                      UUID              Primary key                 Incentive
                                                                          identifier.

  `collector_id`            UUID              FK to `users.id`, NOT NULL  Collector
                                                                          receiving the
                                                                          incentive.

  `collection_request_id`   UUID              FK to                       Related
                                              `collection_requests.id`,   collection
                                              Optional                    request.

  `incentive_amount`        NUMERIC(12,2)     Optional                    Incentive amount.

  `incentive_status`        VARCHAR(30)       NOT NULL                    Pending,
                                                                          approved, paid,
                                                                          or other defined
                                                                          state.

  `recorded_at`             TIMESTAMPTZ       NOT NULL                    Record creation
                                                                          time.
  -----------------------------------------------------------------------------------------

The synopsis mentions transparent incentive mechanisms but does not
define the incentive formula or amount. Those must be decided by the
team.

## 7. Key Relationships

1.  One customer can submit multiple items.
2.  One item can have multiple uploaded images.
3.  One item can have multiple AI assessments if reprocessed or
    reviewed.
4.  One item can have multiple valuation records to preserve estimate
    and final-offer history.
5.  One item can have collection-request records according to the
    workflow and retry policy defined by the team.
6.  One item can have physical inspection records.
7.  A completed purchase is associated with the item and its agreed
    amount.
8.  A purchase can have payment records.
9.  An item can have handover records, and each handover identifies a
    receiving partner.
10. A collector can be associated with collection requests and incentive
    records.

The exact cardinality and history policy should be confirmed before
database migrations are finalized.

## 8. Suggested PostgreSQL Enumerations / Status Values

For an initial implementation, the team may use constrained text values
or PostgreSQL enum types. The following values are proposed, not
prescribed by the synopsis.

  -----------------------------------------------------------------------
  Field                               Suggested values
  ----------------------------------- -----------------------------------
  User role                           `customer`, `collector`, `partner`,
                                      `admin`

  Partner type                        `recycling`, `refurbishment`

  Visible condition                   `good`, `mild`, `damaged`

  Item status                         `submitted`, `under_review`,
                                      `estimated`,
                                      `collection_requested`,
                                      `collected`, `inspected`,
                                      `purchase_completed`,
                                      `transferred`, `closed`

  Valuation status                    `provisional`, `manual_review`,
                                      `inspected`, `finalized`,
                                      `rejected`

  Customer approval                   `pending`, `approved`, `declined`

  Collection status                   `requested`, `scheduled`,
                                      `assigned`, `picked_up`,
                                      `cancelled`, `completed`

  Purchase status                     `pending`, `completed`,
                                      `not_completed`

  Payment status                      `pending`, `completed`, `failed`

  Transfer status                     `pending`, `handed_over`,
                                      `received`

  Incentive status                    `pending`, `approved`, `paid`
  -----------------------------------------------------------------------

The application should validate allowed state transitions. For example,
a purchase must not move to `completed` before final inspection and
customer approval.

## 9. Data Integrity and Validation Rules

-   Every item submission must reference an existing customer account.
-   Every image record must reference an existing item.
-   Image metadata should be validated before a file is accepted for
    processing.
-   AI assessment records should remain distinguishable from
    customer-entered item details.
-   Provisional and final valuation amounts must be stored in separate
    fields or records.
-   A final offer must be linked to an inspection outcome.
-   Purchase completion requires customer approval of the final offer.
-   A handover record must identify the item and receiving partner.
-   Collector incentive records must identify the relevant collector.
-   Foreign-key constraints should prevent orphaned records.
-   Monetary values should use `NUMERIC`, not floating-point database
    types.
-   Timestamps should use `TIMESTAMPTZ`.
-   Sensitive credentials must never be stored in plaintext.
-   Important status changes should be recorded so the workflow can be
    audited.

## 10. Indexing Recommendations

Potential indexes for common application queries:

  ------------------------------------------------------------------------
  Table                    Suggested index         Purpose
  ------------------------ ----------------------- -----------------------
  `users`                  UNIQUE index on `email` Account lookup and
                                                   login.

  `items`                  Index on `customer_id`  List a customer's
                                                   submissions.

  `items`                  Index on `status`       Filter submissions by
                                                   workflow state.

  `item_images`            Index on `item_id`      Retrieve images for an
                                                   item.

  `ai_assessments`         Index on `item_id`      Retrieve assessment
                                                   history.

  `valuations`             Index on `item_id`      Retrieve estimate and
                                                   final-offer records.

  `collection_requests`    Index on `customer_id`, Customer collection
                           `status`                dashboard.

  `collection_requests`    Index on                Collector request
                           `collector_id`,         management.
                           `status`                

  `handover_records`       Index on `partner_id`   Partner receiving
                                                   history.

  `collector_incentives`   Index on `collector_id` Collector incentive
                                                   history.
  ------------------------------------------------------------------------

Indexes should be added based on actual query patterns and measured
performance.

## 11. Backend Module Mapping

A suggested FastAPI backend organization is:

``` text
app/
|
+-- main.py
|
+-- core/
|   +-- config.py
|   +-- security.py
|   +-- database.py
|
+-- models/
|   +-- user.py
|   +-- collector.py
|   +-- partner.py
|   +-- item.py
|   +-- image.py
|   +-- assessment.py
|   +-- pricing.py
|   +-- valuation.py
|   +-- collection.py
|   +-- inspection.py
|   +-- purchase.py
|   +-- payment.py
|   +-- handover.py
|   +-- incentive.py
|
+-- schemas/
|   +-- user.py
|   +-- item.py
|   +-- valuation.py
|   +-- collection.py
|   +-- handover.py
|
+-- routers/
|   +-- auth.py
|   +-- users.py
|   +-- items.py
|   +-- images.py
|   +-- assessments.py
|   +-- valuations.py
|   +-- collections.py
|   +-- inspections.py
|   +-- purchases.py
|   +-- handovers.py
|   +-- partners.py
|   +-- incentives.py
|
+-- services/
|   +-- image_service.py
|   +-- classification_service.py
|   +-- valuation_service.py
|   +-- collection_service.py
|   +-- handover_service.py
|
+-- migrations/
|
+-- tests/
```

This is a proposed module layout. The team may adjust file and module
names to match the implementation.

## 12. Database Migration and Setup Sequence

A suggested implementation order is:

1.  Configure PostgreSQL connection and environment variables.
2.  Create the database and migration setup.
3.  Create `users` and role-related structures.
4.  Create `collector_profiles` and `partners`.
5.  Create `items` and `item_images`.
6.  Create `ai_assessments`, `pricing_rules`, and `valuations`.
7.  Create `collection_requests` and `inspections`.
8.  Create `purchases` and `payments`.
9.  Create `handover_records` and `collector_incentives`.
10. Add foreign keys, unique constraints, checks, and indexes.
11. Test inserts, updates, relationships, and workflow transitions.
12. Add sample development records without using real personal
    information.

## 13. Open Database Decisions

The project documents do not specify the following details. The team
must finalize them:

1.  Whether partner users require login accounts or partner records are
    managed by an administrator.
2.  Exact customer, collector, and partner profile fields.
3.  Whether item categories are stored in a separate category table.
4.  Whether visible-condition labels are stored as a database enum or
    configurable reference table.
5.  Whether every model inference creates a new assessment-history
    record.
6.  How pricing-rule versions and source references are maintained.
7.  Whether a collection request can be rescheduled or reassigned, and
    how history is stored.
8.  Whether one item can have multiple inspections and final offers.
9.  Which payment provider or payment method is used.
10. How collector incentives are calculated and approved.
11. How partner receipt is confirmed.
12. How long images and personal data are retained.
13. Whether soft deletion or archival is required.

## 14. Conclusion

The proposed PostgreSQL schema supports the project's main workflow:
customer registration and item submission, multi-angle image storage,
AI-based category and visible-condition assessment, provisional
valuation, physical inspection, final-offer approval, collection
coordination, purchase and payment records, collector incentives, and
transfer to authorized recycling or refurbishment partners.

The schema is an implementation proposal because the synopsis and Zeroth
Review specify the information and workflows to be recorded but do not
prescribe exact database tables or columns. The team should validate the
relationships and open decisions before creating production migrations.

## 15. Source Basis and Document Status

This document is based on:

-   **BCS586 Synopsis -- Smart E-Waste Recycling and Collection
    System:** customer and collector registration, item submission,
    provisional purchase value, collection requests, pickup scheduling,
    physical inspection, final offer and approval, collected-material
    records, transfers, location-based services, and incentive
    mechanisms.
-   **Smart E-Waste Recycling and Collection System -- Zeroth Review:**
    four-layer architecture, AI and valuation inputs, purchase and
    collection workflow, payment/incentive status, agreed value,
    collection status, receiving partner, and digital handover records.

**Status:** Proposed database design and backend schema. The source
documents require database-backed records but do not provide a
prescribed relational schema. All tables, field names, types,
constraints, indexes, and status enumerations in this document are
proposed for implementation and require team confirmation.
