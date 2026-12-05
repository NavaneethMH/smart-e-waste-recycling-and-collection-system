# Smart E-Waste Recycling and Collection Marketplace
## Phase 0: Architecture Blueprint & Technical Reconciliations

> **Document Version:** 2.0.0 (Marketplace Edition)  
> **Status:** Approved by Project Lead (Phase 0 Completion)  
> **Target Branch:** `feature/marketplace-v2`

---

## 1. System Vision & Marketplace Model

The Smart E-Waste Recycling and Collection Marketplace evolves the existing single-operator platform into a multi-organization ecosystem. It enables:

1. **Customers:** To submit e-waste devices with multi-angle photos, obtain AI visual condition assessments, compare transparent provisional valuation quotes from multiple competing e-waste organizations, select an organization, track doorstep pickups, and accept/reject post-inspection final offers.
2. **Organizations:** Licensed recycling, refurbishing, and collection enterprises that register, undergo administrator verification, configure independent pricing and recovery rules, manage employee rosters (collectors), generate automated and customized provisional offers, conduct physical inspections, and purchase e-waste.
3. **Employees / Collectors:** Field staff belonging strictly 1:1 to a specific parent Organization, tasked with executing doorstep collection routes, performing physical hardware verifications, and logging partner facility handovers.
4. **Authorized Partners:** R2 / CPCB / SPCB certified recycling and refurbishment facilities that receive verified consignments from organizations.
5. **Platform Administrators:** Platform overseers who verify organizations, monitor AI assessment confidence and image validation failure logs, resolve disputes, and audit end-to-end traceability.

---

## 2. Approved Architectural Decisions

| # | Domain | Decision | Technical Rationale & Guardrails |
|---|---|---|---|
| **AD-01** | **Collector Hierarchy** | **Strict 1:1 Employee Binding** | Collectors are registered as `User` with role `collector` and bound via `OrganizationEmployee(user_id, organization_id)`. They cannot perform collections or view data outside their organization's tenant boundary. |
| **AD-02** | **Offer Generation Engine** | **Verified Active Organizations Only** | Automatic provisional offers are generated exclusively by verified, active organizations matching category and condition. Every offer retains an immutable reference to `pricing_rule_version_id`, input parameters, and calculation breakdowns. |
| **AD-03** | **Migration Strategy** | **Additive & Non-Destructive** | Existing tables (`users`, `items`, `ai_assessments`, `valuations`, etc.) are preserved. New tables (`organizations`, `organization_employees`, `organization_pricing_rules`, `marketplace_offers`) attach through safe foreign keys. Zero data loss. |

---

## 3. High-Level Entity-Relationship Model (Marketplace)

```mermaid
erDiagram
    User ||--o| OrganizationEmployee : "is employed as"
    Organization ||--o{ OrganizationEmployee : "employs"
    Organization ||--o{ OrganizationPricingRule : "configures"
    Organization ||--o{ MarketplaceOffer : "issues"
    
    User ||--o{ Item : "submits (as customer)"
    Item ||--o{ ItemImage : "has photos"
    Item ||--o{ AIAssessment : "assessed by"
    Item ||--o{ MarketplaceOffer : "receives offers"
    
    MarketplaceOffer }|--|| OrganizationPricingRule : "derived from"
    
    Item ||--o| CollectionRequest : "scheduled for"
    CollectionRequest }|--|| Organization : "handled by selected"
    CollectionRequest }|--o| OrganizationEmployee : "assigned to"
    
    Item ||--o| Inspection : "physically inspected"
    Inspection }|--|| OrganizationEmployee : "conducted by"
    
    Item ||--o| Purchase : "purchased via"
    Purchase }|--|| Organization : "purchased by"
    
    Item ||--o{ HandoverRecord : "handed over"
    HandoverRecord }|--|| Partner : "received by"
    HandoverRecord }|--|| OrganizationEmployee : "delivered by"
```

---

## 4. End-to-End Workflow Stages

1. **Stage 1: Customer Submission & Image Validation**
   - Customer submits device specs and uploads 4-angle photos.
   - Server-side file validation (format, size, corruption) and content validation (`ACCEPTED`, `REVIEW_REQUIRED`, `REJECTED`).
2. **Stage 2: AI Computer Vision Assessment**
   - Dual-head ResNet18 predicts category and visible condition (`good`, `mild`, `damaged`).
   - Confidence threshold `< 0.70` flags `manual_review_required`.
3. **Stage 3: Multi-Organization Provisional Valuation**
   - Active, verified organizations with matching pricing rules evaluate the assessed item.
   - Each organization generates a versioned `MarketplaceOffer`.
4. **Stage 4: Customer Offer Comparison & Selection**
   - Customer compares competing offers and selects their preferred organization.
   - Selection locks the item to that organization.
5. **Stage 5: Doorstep Pickup & Physical Inspection**
   - The selected organization assigns an internal employee/collector.
   - Collector arrives, inspects physical/internal state, and issues the verified final offer.
6. **Stage 6: Customer Final Decision & Handover Traceability**
   - Customer accepts or rejects final offer.
   - On acceptance: Purchase is completed, and item transfer to authorized partner is logged.

---

## 5. Security & Isolation Matrix

- **Customer:** Scoped strictly to items where `customer_id == current_user.id`.
- **Organization:** Scoped strictly to marketplace items where offers are made, and internal data where `organization_id == current_user.organization_id`.
- **Collector:** Scoped strictly to tasks assigned to `collector_id == current_user.id` within their organization.
- **Admin:** System-wide governance, organization verification, and global audit inspection.
