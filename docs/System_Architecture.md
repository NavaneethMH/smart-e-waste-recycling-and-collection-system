# Smart E-Waste Recycling and Collection System

## Document 06 -- System Architecture Document

**Project:** Smart E-Waste Recycling and Collection System\
**Course:** BCS586 -- Mini Project\
**Batch:** 2027_CSE_23\
**Institution:** K. S. Institute of Technology\
**Guide:** Mr. Prashanth H S

------------------------------------------------------------------------

## 1. Purpose

This document describes the proposed system architecture for the Smart
E-Waste Recycling and Collection System. It explains the major
application layers, their responsibilities, data movement, technology
choices, and the interaction between customers, informal collectors, and
authorized recycling or refurbishment partners.

The four-layer architecture follows the System Architecture section of
the Zeroth Review. The selected implementation stack reflects the team's
current choices and is distinguished from the technology options listed
in the synopsis.

## 2. Architecture Objectives

The architecture is intended to:

1.  Accept customer and collector registrations, item details, and
    multi-angle images.
2.  Identify e-waste categories and assess visible condition from
    uploaded images.
3.  Generate a provisional value using transparent valuation rules and
    available pricing data.
4.  Support offer review, physical inspection, customer approval, pickup
    scheduling, and collector coordination.
5.  Maintain digital records of collection, payment or incentive status,
    and handover.
6.  Record transfer to an appropriate authorized recycling or
    refurbishment partner.
7.  Support evaluation of classification performance, valuation error,
    usability, workflow completion, and response time.

## 3. High-Level System Architecture

``` mermaid
flowchart TB
    subgraph Actors["Application Users"]
        C[Customer]
        IC[Informal Collector]
        RP[Authorized Recycling / Refurbishment Partner]
        OP[System Operator]
    end

    subgraph Presentation["Responsive Web Application"]
        UI[React.js User Interface]
        CU[Customer Workflow]
        CW[Collector Workflow]
        PW[Partner / Receiving Workflow]
    end

    subgraph Backend["FastAPI Application Layer"]
        AUTH[Authentication and Authorization]
        ITEM[Item Submission Service]
        VAL[Identification and Valuation Service]
        COL[Collection and Logistics Service]
        TRACE[Traceability and Handover Service]
    end

    subgraph AI["AI and Valuation Layer"]
        IMG[Image Validation and Preprocessing]
        MODEL[Image Classification Model]
        COND[Visible-Condition Assessment]
        RULES[Rule-Based Valuation Engine]
        REVIEW[Manual Review for Uncertain Predictions]
    end

    subgraph Data["Data Layer"]
        DB[(PostgreSQL Database)]
        STORE[(Image Storage)]
        PRICING[(Configured Pricing References)]
    end

    subgraph External["External / Operational Services"]
        MAP[OpenStreetMap and Leaflet]
        COLLECT[Collection Operations]
        PARTNERS[Authorized Downstream Partners]
    end

    C --> UI
    IC --> UI
    RP --> UI
    OP --> UI

    UI --> CU
    UI --> CW
    UI --> PW

    CU --> AUTH
    CW --> AUTH
    PW --> AUTH

    CU --> ITEM
    ITEM --> IMG
    ITEM --> STORE
    IMG --> MODEL
    MODEL --> COND
    COND --> RULES
    PRICING --> RULES
    MODEL --> REVIEW
    REVIEW --> VAL
    RULES --> VAL

    VAL --> DB
    ITEM --> DB
    COL --> DB
    TRACE --> DB

    CU --> COL
    CW --> COL
    COL --> MAP
    COL --> COLLECT
    COL --> TRACE
    TRACE --> PARTNERS
    PW --> TRACE
```

**Architecture note:** This diagram expands the four layers in the
Zeroth Review into implementation components using the team's selected
stack. It is a proposed logical architecture, not a claim that all
components or external integrations have already been implemented.

## 4. Four-Layer Architecture

The Zeroth Review defines four major layers.

### 4.1 Layer 1 -- User and Item Submission Layer

**Responsibilities**

-   Customer registration.
-   Collector registration.
-   Multi-angle image upload.
-   Item-detail submission.
-   Pickup-request submission.

**Inputs**

-   User and account details.
-   E-waste item details.
-   Multiple photographs of the same item.
-   Collection-related information.

**Outputs**

-   Registered user or collector records.
-   Item submission record.
-   Image references.
-   Collection request, when submitted.

**Implementation mapping**

-   React.js provides the responsive browser interface.
-   FastAPI exposes application endpoints.
-   PostgreSQL stores user, item, and request records.
-   Image files are stored using the image-storage approach selected for
    deployment.

### 4.2 Layer 2 -- Identification and Valuation Layer

**Responsibilities**

-   Image preprocessing.
-   E-waste category prediction.
-   Visible-condition assessment.
-   Provisional price calculation.

**Processing sequence**

1.  Receive submitted image references and item details.
2.  Validate image files and check image quality.
3.  Preprocess images for model inference.
4.  Predict the e-waste category.
5.  Assess visible condition and damage indicators.
6.  Retrieve applicable configured pricing references.
7.  Calculate a provisional estimate.
8.  Store the prediction and estimate with the submission record.
9.  Route uncertain predictions for manual review where required.

**Implementation mapping**

-   OpenCV supports image processing.
-   PyTorch supports the image-classification model.
-   The valuation module applies configured rules and available pricing
    data.
-   FastAPI coordinates inference and application-level processing.

**Operational limitation**

Images can show visible condition but cannot reliably confirm internal
damage or whether a device works. The estimate must remain provisional.
Physical inspection and customer approval are required for final
valuation.

### 4.3 Layer 3 -- Purchase and Logistics Layer

**Responsibilities**

-   Customer offer review.
-   Physical inspection.
-   Final-offer presentation.
-   Customer approval.
-   Pickup scheduling.
-   Collector coordination.

**Processing sequence**

1.  Customer reviews the provisional estimate.
2.  Customer confirms interest in proceeding.
3.  Collection is coordinated.
4.  Physical inspection is performed.
5.  Final offer is determined.
6.  Customer approves or declines the final offer.
7.  If approved, purchase and collection are completed.

**Implementation mapping**

-   FastAPI manages purchase and collection workflow endpoints.
-   PostgreSQL stores offer, inspection, collection, and status records.
-   The web interface displays customer and collector status.
-   OpenStreetMap with Leaflet can support location visualization and
    pickup coordination.

### 4.4 Layer 4 -- Traceability and Recycling Layer

**Responsibilities**

-   Digital handover records.
-   Payment and incentive status.
-   Transfer to authorized recycling or refurbishment partners.
-   Recording the receiving partner.

**Processing sequence**

1.  Record the agreed value and purchase status.
2.  Record collection status.
3.  Record payment status and relevant collector incentive status.
4.  Record the transfer to the downstream partner.
5.  Record the receiving partner and handover details.
6.  Update the transfer status.

**Implementation mapping**

-   PostgreSQL maintains item, collection, payment/incentive, and
    handover records.
-   FastAPI enforces workflow transitions and record updates.
-   Authorized partner information is associated with the transfer
    record.

## 5. Component Responsibilities

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  React.js frontend                   Responsive interface for customers
                                      and collectors; forms, image
                                      upload, estimate display, and
                                      status views.

  FastAPI backend                     Application APIs, request
                                      validation, workflow coordination,
                                      and access control.

  Authentication module               Login, token validation, and
                                      role-based access checks.

  Item submission service             Accept item details and image
                                      references; create submission
                                      records.

  Image-processing module             Validate and preprocess uploaded
                                      images.

  Classification model                Predict the e-waste category from
                                      submitted images.

  Visible-condition assessment        Assess visible condition and damage
                                      indicators.

  Valuation engine                    Generate a provisional estimate
                                      from category, condition, available
                                      details, and configured pricing
                                      references.

  Manual-review workflow              Handle uncertain or low-confidence
                                      predictions.

  Collection service                  Manage collection requests, pickup
                                      coordination, and status updates.

  Inspection and offer workflow       Record physical inspection, final
                                      offer, and customer decision.

  Traceability service                Record agreed value,
                                      payment/incentive status,
                                      handovers, and receiving partner.

  PostgreSQL                          Persist application and workflow
                                      records.

  Image storage                       Store uploaded item photographs and
                                      provide references to the
                                      application.

  Map/location service                Support location-based coordination
                                      where available.
  -----------------------------------------------------------------------

## 6. Selected Technology Stack

The team has selected the following implementation stack:

  -----------------------------------------------------------------------
  Layer                   Selected technology     Purpose
  ----------------------- ----------------------- -----------------------
  Frontend                React.js                Responsive web
                                                  interface.

  Backend                 Python FastAPI          REST API and
                                                  application logic.

  Database                PostgreSQL              Structured application
                                                  and workflow records.

  AI/ML framework         PyTorch                 Image-classification
                                                  model development and
                                                  inference.

  Image processing        OpenCV                  Image validation and
                                                  preprocessing.

  Authentication          JWT                     Token-based
                                                  authentication for
                                                  protected API access.

  Maps                    OpenStreetMap + Leaflet Location visualization
                                                  and pickup
                                                  coordination.
  -----------------------------------------------------------------------

### 6.1 Difference from the Synopsis Technology Options

The synopsis lists HTML, CSS, JavaScript, Flask or FastAPI, MySQL,
OpenCV, TensorFlow or PyTorch, an image-classification model, and Google
Maps API or OpenStreetMap.

The current team choices refine those options:

-   React.js is selected for the frontend.
-   FastAPI is selected as the backend framework.
-   PostgreSQL is selected instead of the MySQL option in the synopsis.
-   PyTorch is selected as the deep-learning framework.
-   OpenCV is selected for image processing.
-   JWT is selected for token-based authentication.
-   OpenStreetMap with Leaflet is selected for map functionality.

These choices are implementation decisions and should be reflected
consistently in the source code and technical documents.

## 7. Logical Data Flow

``` mermaid
flowchart TD
    A[Customer enters item details] --> B[Uploads multi-angle images]
    B --> C[Image validation]
    C --> D[Image preprocessing]
    D --> E[Category prediction]
    E --> F[Visible-condition assessment]
    F --> G[Valuation rules and available pricing data]
    G --> H[Provisional estimate]
    H --> I[Customer reviews estimate]
    I --> J{Confirms interest?}
    J -->|No| K[Submission does not proceed to purchase]
    J -->|Yes| L[Collection request]
    L --> M[Pickup coordination]
    M --> N[Physical inspection]
    N --> O[Final offer]
    O --> P{Customer approves?}
    P -->|No| Q[Purchase not completed]
    P -->|Yes| R[Purchase and collection]
    R --> S[Record agreed value and payment status]
    S --> T[Record handover and receiving partner]
    T --> U[Transfer to authorized recycling / refurbishment partner]
```

## 8. Data Storage Architecture

The database is responsible for maintaining structured application
records. Image files should be stored using a suitable file-storage
mechanism, with their references and associated submission metadata
maintained in PostgreSQL.

  -----------------------------------------------------------------------
  Data group                          Example information
  ----------------------------------- -----------------------------------
  User records                        User identity, role, and account
                                      details.

  Item submissions                    Item details, submission owner, and
                                      submission status.

  Image metadata                      Image reference, associated item,
                                      and upload information.

  AI predictions                      Predicted category,
                                      visible-condition result, and
                                      confidence/review information where
                                      available.

  Valuation records                   Provisional estimate, pricing-rule
                                      reference, and final inspected
                                      offer.

  Collection records                  Request, pickup coordination,
                                      collector, and collection status.

  Inspection records                  Inspection outcome and final-offer
                                      details.

  Payment/incentive records           Agreed value, payment status, and
                                      collector incentive status.

  Partner records                     Authorized receiving partner
                                      information.

  Handover records                    Item transfer, receiving partner,
                                      and handover status.
  -----------------------------------------------------------------------

The detailed table definitions, columns, constraints, and relationships
are covered in the separate Database Design / Backend Schema document.

## 9. External Service Integration

### 9.1 Map and Location Services

OpenStreetMap with Leaflet is the selected map approach.

Potential use in the application:

-   Display relevant pickup or collection locations.
-   Support location-based coordination.
-   Visualize partner or collection locations where data is available.

The exact geocoding, routing, and address-validation services are not
specified in the project synopsis and must be selected separately if
required.

### 9.2 Pricing References

The valuation engine requires configured pricing rules and available
market or partner pricing data.

The project documents do not identify a fixed or validated pricing
source. The team must select, document, and verify the source before
relying on it for valuation evaluation.

### 9.3 Authorized Recycling and Refurbishment Partners

The system must support transfer to appropriate authorized recycling or
refurbishment partners and record the receiving partner.

Specific partner organizations, integration APIs, and agreements are not
identified in the source documents.

## 10. Security and Access-Control Architecture

The following is the proposed application-level security approach based
on the selected JWT implementation and the need to support distinct user
roles.

-   Authenticate users before allowing access to protected workflows.
-   Validate JWTs on protected backend endpoints.
-   Enforce role-based access for customer, collector, and
    partner/operational functions.
-   Restrict customers to their own submissions and related records.
-   Restrict collectors to the collection records they are permitted to
    manage.
-   Validate uploaded file type and size before processing.
-   Avoid exposing direct storage paths or unnecessary internal
    identifiers.
-   Validate all API inputs on the backend.
-   Keep credentials and secret keys in environment configuration rather
    than source code.
-   Record important workflow changes for traceability.

Exact role permissions, token expiry, refresh-token strategy, and
retention policy must be finalized in the implementation.

## 11. Deployment Architecture

The initial prototype is intended to use a Python backend, responsive
web interface, database-backed records, and location services where
available.

A deployment arrangement consistent with the selected stack is:

``` mermaid
flowchart TB
    B[User Browser / Smartphone] --> FE[React Web Application]
    FE --> API[FastAPI Application]
    API --> DB[(PostgreSQL Database)]
    API --> FS[Image File Storage]
    API --> ML[PyTorch Inference and OpenCV Processing]
    API --> MAP[OpenStreetMap / Leaflet Integration]
```

The deployment environment, hosting provider, domain, object-storage
provider, and production topology have not yet been finalized.

## 12. Architecture Quality Considerations

  -----------------------------------------------------------------------
  Quality attribute                   Architectural consideration
  ----------------------------------- -----------------------------------
  Modularity                          Separate submission,
                                      identification, valuation,
                                      collection, and traceability
                                      responsibilities.

  Maintainability                     Keep model inference, valuation
                                      rules, and workflow logic in
                                      distinct modules.

  Usability                           Provide a responsive interface
                                      suitable for browser and smartphone
                                      use.

  Reliability                         Validate inputs and maintain clear
                                      workflow states and records.

  Traceability                        Record agreed value, collection
                                      status, payment/incentive status,
                                      and receiving partner.

  Performance                         Check image dimensions and quality;
                                      use CPU-capable inference where
                                      practical for the initial
                                      prototype.

  Security                            Use authenticated API access and
                                      role-based authorization.

  Extensibility                       Keep category definitions, pricing
                                      rules, and partner information
                                      configurable where practical.
  -----------------------------------------------------------------------

## 13. Failure and Exception Paths

  -----------------------------------------------------------------------
  Failure or exception                Expected architectural response
  ----------------------------------- -----------------------------------
  Image upload fails                  Return an upload error and allow
                                      the user to retry.

  Image quality is inadequate         Request a clearer image or route
                                      the submission for review.

  Model inference fails               Record the processing failure and
                                      avoid generating an unsupported
                                      prediction.

  Prediction confidence is low        Flag the case for manual review.

  Pricing reference is unavailable    Do not invent a guaranteed
                                      estimate; use a documented fallback
                                      or manual review.

  Database operation fails            Return an appropriate error and
                                      avoid reporting the operation as
                                      completed.

  Map service is unavailable          Keep the core submission and
                                      collection records usable; location
                                      features may be unavailable.

  Customer declines final offer       Do not mark the purchase as
                                      completed.

  Partner handover is incomplete      Keep the transfer pending until the
                                      receiving handover is recorded.
  -----------------------------------------------------------------------

## 14. Architecture Constraints and Assumptions

### Constraints from the project documents

-   The system is a web-based e-waste collection platform.
-   Customer images are captured from multiple angles.
-   Image analysis identifies category and visible condition.
-   The generated value is provisional.
-   Physical inspection and customer approval are required for final
    valuation.
-   Collector registration, collection workflows, and handover records
    are required.
-   Transfer to authorized recycling or refurbishment partners is part
    of the proposed workflow.
-   The initial prototype should use a responsive interface and
    transparent rule-based valuation.

### Current implementation assumptions

-   React.js is used for the frontend.
-   FastAPI is used for the backend.
-   PostgreSQL is used for structured records.
-   PyTorch and OpenCV are used for the AI/image-processing pipeline.
-   JWT is used for token-based authentication.
-   OpenStreetMap and Leaflet are used for map functionality.

These implementation choices should be reviewed if the team changes its
stack.

## 15. Architecture Decisions Still to Be Finalized

1.  Image storage: local storage for development or object storage for
    deployment.
2.  Exact model architecture and inference interface.
3.  Supported e-waste categories and image-input rules.
4.  Confidence threshold and manual-review procedure.
5.  Pricing-data source and valuation-rule maintenance.
6.  Exact database schema and retention policy.
7.  Collector assignment and pickup scheduling logic.
8.  Partner access and handover-confirmation process.
9.  Payment workflow and incentive calculation.
10. Hosting, deployment, monitoring, and backup arrangements.

## 16. Conclusion

The proposed architecture organizes the Smart E-Waste Recycling and
Collection System into four layers: User and Item Submission,
Identification and Valuation, Purchase and Logistics, and Traceability
and Recycling.

The architecture connects customer image submission and provisional
valuation with physical inspection, customer-approved purchase,
collection coordination, and recorded transfer to authorized recycling
or refurbishment partners. The selected implementation stack provides a
practical structure for developing the responsive web prototype while
preserving the workflow and operational limitations described in the
project documents.

## 17. Source Basis and Document Status

This document is based on:

-   **Smart E-Waste Recycling and Collection System -- Zeroth Review:**
    System Architecture, Proposed System, Goals, Methodology, AI-Based
    Identification and Valuation, Purchase and Collection Workflow,
    Requirements, and Data/Pricing Inputs.
-   **BCS586 Synopsis -- Smart E-Waste Recycling and Collection
    System:** project abstract, proposed direct-purchase model, user
    workflows, and software requirements.

**Status:** Proposed system architecture for implementation planning.
The four main layers follow the Zeroth Review. Detailed components,
security controls, deployment arrangements, and selected technology
mappings are implementation design decisions.
