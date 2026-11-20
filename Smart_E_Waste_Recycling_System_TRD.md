# TECHNICAL REQUIREMENTS DOCUMENT (TRD)

## Smart E-Waste Recycling and Collection System

  Document field      Value
  ------------------- ---------------------------------------------------
  Project             Smart E-Waste Recycling and Collection System
  Academic context    BCS586 -- Mini Project
  Institution         K. S. Institute of Technology
  Department          Computer Science and Engineering
  Batch               2027_CSE_23
  Version             1.0
  Status              Initial Draft -- Subject to Team and Guide Review
  Related documents   PRD v1.0; SRS v1.0

------------------------------------------------------------------------

## Document Control and Purpose

This Technical Requirements Document describes the proposed technical
architecture, technology choices, component responsibilities,
interfaces, development standards, deployment requirements and technical
verification approach for the Smart E-Waste Recycling and Collection
System.

It is based on the project scope in the BCS586 Synopsis and Zeroth
Review and the functional requirements established in the PRD and SRS.

### Source requirements versus implementation decisions

The academic project documents specify a web-based system, Python, Flask
or FastAPI, MySQL, OpenCV, TensorFlow or PyTorch, an
image-classification model, and Google Maps API or OpenStreetMap. They
also describe multi-angle images, category and visible-condition
assessment, provisional valuation, collection workflows, physical
inspection, customer approval and handover records.

For this implementation plan, the team has selected:

-   React.js for the frontend.
-   FastAPI for the backend.
-   PostgreSQL for persistence.
-   PyTorch for model development and inference.
-   OpenCV for image preprocessing.
-   JWT for API authentication.
-   OpenStreetMap and Leaflet for map display.

React.js, PostgreSQL, JWT and Leaflet are project implementation
choices. They are not all explicitly mandated by the original synopsis.
The team should confirm these choices with its guide before treating
them as final institutional requirements.

------------------------------------------------------------------------

## 1. Technical Objectives

The technical solution shall:

1.  Provide a responsive web application for customers, collectors and
    administrators.
2.  Expose backend functionality through documented REST APIs.
3.  Persist user, item, offer, collection and handover information in a
    relational database.
4.  accept multiple images for each submitted item.
5.  Perform image preprocessing and AI-based category and
    visible-condition prediction.
6.  Generate a provisional estimate through configurable valuation
    rules.
7.  Keep provisional estimates distinct from final inspected offers.
8.  Support collector assignment, collection updates and material
    handovers.
9.  Apply authentication, authorization, validation and controlled file
    access.
10. Remain modular so that the model, valuation rules or interface can
    be updated independently.

------------------------------------------------------------------------

## 2. Proposed Technology Stack

  -----------------------------------------------------------------------
  Layer                   Selected technology     Technical purpose
  ----------------------- ----------------------- -----------------------
  Frontend                React.js                Responsive
                                                  browser-based interface

  Frontend language       JavaScript or           Client-side application
                          TypeScript              logic

  Frontend styling        CSS or a selected       Layout and responsive
                          component/styling       presentation
                          system                  

  Backend                 Python FastAPI          REST API and business
                                                  logic

  Database                PostgreSQL              Relational data
                                                  persistence

  ORM / database access   SQLAlchemy or SQLModel  Database mapping and
                                                  queries

  Database migrations     Alembic                 Version-controlled
                                                  schema changes

  AI framework            PyTorch                 Model training and
                                                  inference

  Image processing        OpenCV                  Image validation and
                                                  preprocessing

  API authentication      JWT                     Authenticated API
                                                  access

  Password hashing        Argon2id or bcrypt      Secure password storage

  Map data                OpenStreetMap           Map tiles and
                                                  geographic context

  Map display             Leaflet                 Interactive map
                                                  interface

  API documentation       OpenAPI generated by    API contract and
                          FastAPI                 testing

  Version control         Git                     Source-code history and
                                                  collaboration

  Testing                 Pytest and frontend     Automated verification
                          testing tools           
  -----------------------------------------------------------------------

The exact library versions shall be selected and pinned during project
setup. Do not use unpinned latest versions in a reproducible deployment.

------------------------------------------------------------------------

## 3. High-Level Architecture

### 3.1 Logical Architecture

``` text
+------------------------------------------------------+
|                  User Interface                      |
|                                                      |
| Customer UI | Collector UI | Admin UI | Partner View |
|                    React.js                         |
+---------------------------+--------------------------+
                            |
                       HTTPS / REST
                            |
+---------------------------v--------------------------+
|                    FastAPI Backend                   |
|                                                      |
| Authentication | User Management | Item Management  |
| Prediction API | Valuation Service | Offer Service   |
| Collection     | Inspection       | Partner Service  |
| Handover       | Payment Status   | Admin Service    |
+-----------+----------------+-------------------------+
            |                |
            |                |
+-----------v-------+  +-----v-------------------------+
| PostgreSQL        |  | AI Inference Component        |
|                   |  |                              |
| Users             |  | Image preprocessing          |
| Items             |  | Category prediction          |
| Images            |  | Condition prediction         |
| Predictions       |  | Confidence / review status   |
| Offers            |  | PyTorch + OpenCV             |
| Collection        |  +------------------------------+
| Inspection        |
| Partners          |
| Handovers         |
+-------------------+

External map display: OpenStreetMap + Leaflet
```

### 3.2 Component Responsibilities

**React frontend** - Display role-specific screens. - Collect and
validate user input. - Upload multiple images. - Display category,
condition and provisional estimate. - Show offer, collection and
transfer statuses. - Communicate with backend APIs.

**FastAPI backend** - Authenticate users and authorize operations. -
Validate requests and uploaded files. - Coordinate database
operations. - Invoke AI inference. - Execute valuation rules. - Manage
offers, collection requests and inspection records. - Maintain partner
and handover records.

**PostgreSQL** - Store structured application records. - Enforce
relationships and database constraints. - Preserve workflow and
transaction history. - Store references to image files rather than large
image binaries in ordinary relational columns, unless a deliberate
alternative is selected.

**AI inference component** - Preprocess submitted images. - Predict the
e-waste category. - Predict visible condition as Good, Mild or
Damaged. - Return available confidence information. - Identify uncertain
predictions for review.

**Map interface** - Display pickup and partner locations when
coordinates are available. - Support visual collection planning. -
Remain optional for core submission, prediction and valuation workflows.

------------------------------------------------------------------------

## 4. Frontend Technical Requirements

### 4.1 Application Structure

The frontend shall be organized by feature or domain rather than placing
all components in a single file.

Suggested structure:

``` text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── forms/
│   │   ├── layout/
│   │   └── maps/
│   ├── features/
│   │   ├── auth/
│   │   ├── customer/
│   │   ├── items/
│   │   ├── predictions/
│   │   ├── offers/
│   │   ├── collections/
│   │   ├── collector/
│   │   ├── partners/
│   │   └── admin/
│   ├── pages/
│   ├── services/
│   ├── hooks/
│   ├── routes/
│   ├── utils/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
├── package.json
└── .env.example
```

The exact directory names may be adjusted, but feature boundaries should
remain clear.

### 4.2 Required Screens

  -----------------------------------------------------------------------
  Screen                              Main functionality
  ----------------------------------- -----------------------------------
  Landing page                        Explain the platform and provide
                                      navigation

  Registration                        Create customer or collector
                                      account

  Login                               Authenticate users

  Customer dashboard                  View submissions, offers and
                                      requests

  Item submission                     Enter device details and upload
                                      images

  Prediction result                   Display category, visible condition
                                      and estimate

  Offer details                       Review provisional and final offers

  Collection tracking                 Display pickup request and status

  Collector dashboard                 View assigned collection requests

  Collection details                  Update collection progress and
                                      record material

  Admin dashboard                     Manage users, rules, requests and
                                      partners

  Inspection screen                   Record physical inspection and
                                      final offer

  Partner/transfer screen             Record partner receipt and
                                      handover, if partner-facing access
                                      is implemented
  -----------------------------------------------------------------------

### 4.3 Frontend Behaviour

-   Use protected routes for authenticated screens.
-   Hide or disable actions not permitted for the user's role.
-   Do not rely on frontend checks as the only authorization mechanism;
    the backend must enforce permissions.
-   Display loading states during image upload and model inference.
-   Display actionable errors for invalid input or failed operations.
-   Clearly distinguish provisional estimates from final offers.
-   Avoid displaying a successful status until the backend confirms the
    operation.

### 4.4 Image Upload Behaviour

-   Allow multiple image selection.
-   Show selected image previews.
-   Allow removal of an image before submission.
-   Display upload progress where practical.
-   Validate file type and size on the client for usability.
-   Repeat all security-critical file validation on the backend.

------------------------------------------------------------------------

## 5. Backend Technical Requirements

### 5.1 Backend Structure

Suggested FastAPI project structure:

``` text
backend/
├── app/
│   ├── main.py
│   ├── api/
│   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   ├── users.py
│   │   │   ├── items.py
│   │   │   ├── images.py
│   │   │   ├── predictions.py
│   │   │   ├── valuations.py
│   │   │   ├── offers.py
│   │   │   ├── collections.py
│   │   │   ├── inspections.py
│   │   │   ├── payments.py
│   │   │   ├── collectors.py
│   │   │   ├── partners.py
│   │   │   ├── handovers.py
│   │   │   └── admin.py
│   │   └── dependencies.py
│   ├── core/
│   │   ├── config.py
│   │   ├── security.py
│   │   └── permissions.py
│   ├── models/
│   ├── schemas/
│   ├── services/
│   │   ├── image_service.py
│   │   ├── prediction_service.py
│   │   ├── valuation_service.py
│   │   ├── collection_service.py
│   │   └── handover_service.py
│   ├── repositories/
│   ├── db/
│   │   ├── session.py
│   │   └── base.py
│   └── utils/
├── ml/
│   ├── model/
│   ├── preprocessing/
│   ├── inference/
│   └── evaluation/
├── tests/
├── alembic/
├── requirements.txt
├── alembic.ini
└── .env.example
```

### 5.2 Backend Layer Responsibilities

-   **Routes:** Receive HTTP requests and return responses.
-   **Schemas:** Validate request and response data.
-   **Services:** Implement business rules and coordinate operations.
-   **Repositories:** Encapsulate database queries where this pattern is
    used.
-   **Models:** Define database entities.
-   **Core:** Provide configuration, security and permission utilities.
-   **ML module:** Load the model and perform inference.
-   **Tests:** Verify API, service and integration behaviour.

### 5.3 API Design Rules

-   Use a consistent `/api/v1/` prefix.
-   Use plural resource names where appropriate.
-   Use JSON for structured request and response bodies.
-   Use multipart form data for image uploads.
-   Validate request bodies and path parameters.
-   Return suitable HTTP status codes.
-   Do not expose stack traces or secrets in API responses.
-   Enforce ownership and role permissions on every protected resource.
-   Document request and response schemas through OpenAPI.

------------------------------------------------------------------------

## 6. Database Technical Requirements

### 6.1 Database Selection

PostgreSQL is selected for the implementation because the application
requires related records for users, items, images, predictions, offers,
collection requests, inspections, payments, partners and handovers.

### 6.2 Logical Entities

The initial database design shall account for:

1.  Users
2.  Customer profiles, if separate from users
3.  Collector profiles
4.  E-waste items
5.  Item images
6.  AI predictions
7.  Valuation rules
8.  Provisional offers
9.  Collection requests
10. Inspections
11. Final offers
12. Payment records
13. Incentive records
14. Partners
15. Handover records
16. Status history

The final relational schema, column definitions, foreign keys, indexes
and ER diagram shall be delivered in the Backend Schema / Database
Design Document.

### 6.3 Database Rules

-   Use primary keys for entity identity.
-   Use foreign keys for relationships.
-   Add unique constraints for fields such as account email where
    appropriate.
-   Store monetary amounts using an exact decimal type rather than
    floating-point types.
-   Store timestamps consistently, preferably in UTC at the database
    boundary.
-   Use transactions for operations that update related records.
-   Use migrations for schema changes.
-   Index frequently queried foreign keys and status fields after
    reviewing actual query patterns.
-   Avoid storing passwords or authentication secrets in plaintext.

### 6.4 Image Storage

Images should be stored in controlled file or object storage. PostgreSQL
should store metadata and file references, such as:

-   Image identifier.
-   Item identifier.
-   Storage key or path.
-   Original filename, if retained safely.
-   MIME type.
-   File size.
-   Upload timestamp.
-   Image view or capture type, if collected.

The storage provider and production retention policy are deployment
decisions. For local development, a protected local upload directory may
be used.

------------------------------------------------------------------------

## 7. AI/ML Technical Requirements

### 7.1 Model Responsibilities

The model shall support two prediction tasks:

1.  E-waste category identification.
2.  Visible-condition classification.

The system must not infer or claim internal electrical or hardware
functionality from photographs alone.

### 7.2 Initial Condition Classes

  -----------------------------------------------------------------------
  Class ID                Label                   Annotation guidance
  ----------------------- ----------------------- -----------------------
  0                       Good                    Little or no visible
                                                  external damage

  1                       Mild                    Minor scratches, dents,
                                                  cracks or visible wear

  2                       Damaged                 Major visible damage,
                                                  broken components or
                                                  severe deformation
  -----------------------------------------------------------------------

The class IDs are proposed encoding values. The class names and
annotation guidance shall be maintained consistently across the dataset,
training code and API responses.

### 7.3 Category Classes

The project review identifies common e-waste categories including
phones, computers, TVs, cables and appliances. The team shall finalize
the model's actual category list based on dataset availability and
prototype scope.

### 7.4 Dataset Organization

A proposed directory structure is:

``` text
dataset/
├── train/
│   ├── category_a/
│   ├── category_b/
│   └── ...
├── validation/
│   ├── category_a/
│   ├── category_b/
│   └── ...
└── test/
    ├── category_a/
    ├── category_b/
    └── ...
```

If category and condition are trained as separate prediction tasks, the
annotation format must preserve both labels for each image or item. The
team must decide whether to use separate models, a multi-head model, or
another architecture and document that decision.

### 7.5 Data Preparation

-   Verify image readability.
-   Remove corrupt or unusable files.
-   Normalize labels.
-   Resize images to the selected model input dimensions.
-   Apply training augmentation only to training data.
-   Keep validation and test data separate from training augmentation.
-   Avoid data leakage between splits, particularly images of the same
    physical item.
-   Record dataset source and usage permissions.

### 7.6 Model Architecture

A pretrained ResNet18 or MobileNet architecture may be evaluated as an
initial transfer-learning baseline. The final model shall be selected
based on measured performance, inference time, memory use and
suitability for the available hardware.

The architecture choice is a recommendation for implementation, not a
requirement fixed by the synopsis.

### 7.7 Model Input and Output

**Input** - One or more validated item images. - Consistent
preprocessing configuration.

**Output** - Predicted category. - Predicted condition. - Available
class confidence scores. - Model version. - Inference status.

For multi-image submissions, the team must define how individual image
predictions are combined into an item-level result. This aggregation
policy must be documented and tested rather than assumed.

### 7.8 Model Evaluation

Report: - Accuracy. - Precision. - Recall. - F1-score. - Confusion
matrix. - Inference time.

For valuation, report the difference between provisional estimate and
final inspected offer separately from classification metrics.

### 7.9 Model Packaging and Loading

-   Store trained model weights as versioned artifacts.
-   Store the model configuration and class-label mapping with the
    model.
-   Load the model once during application startup or through a
    dedicated inference service.
-   Do not reload model weights for every request.
-   Handle model-loading and inference failures explicitly.
-   Record the model version used for each prediction.

------------------------------------------------------------------------

## 8. Image Processing Pipeline

Proposed pipeline:

``` text
Uploaded Image
      |
      v
File Type and Size Validation
      |
      v
Image Decode and Integrity Check
      |
      v
Orientation / Color Handling
      |
      v
Resize and Normalize
      |
      v
Model Inference
      |
      v
Category + Visible Condition
      |
      v
Confidence / Review Check
      |
      v
Persist Prediction
```

### Technical rules

-   Validate the actual file content, not only the filename extension.
-   Reject unsupported or corrupt images.
-   Apply the same preprocessing used during model training.
-   Keep preprocessing parameters versioned with the model.
-   Avoid modifying original uploads unless a separate processed copy is
    intentionally stored.
-   Ensure inference errors are distinguishable from low-confidence
    predictions.

------------------------------------------------------------------------

## 9. Provisional Valuation Engine

### 9.1 Responsibility

The valuation engine shall calculate an indicative purchase estimate
using available category, condition and pricing information.

### 9.2 Inputs

-   Predicted e-waste category.
-   Predicted visible condition.
-   User-provided model or specifications where available.
-   Weight or quantity where relevant.
-   Configured valuation rules.
-   Available market or partner data.

### 9.3 Processing Requirements

1.  Validate the required inputs.
2.  Retrieve the applicable active valuation rule.
3.  Calculate the provisional estimate.
4.  Store the amount and relevant rule reference.
5.  Return the estimate with an explicit provisional status.
6.  Preserve the estimate when a later physical inspection produces a
    different final offer.

### 9.4 Rule Configuration

Valuation rules should be stored as data rather than hard-coded
throughout application routes. Administrators should be able to update
permitted rules through controlled backend operations.

The exact formula, currency, rate source, condition adjustments and
fallback behaviour must be finalized by the team. This TRD does not
invent market prices.

### 9.5 Final Valuation

Final valuation shall be recorded after physical inspection. Customer
approval shall be required before purchase completion. The AI model
shall not independently confirm the final price.

------------------------------------------------------------------------

## 10. Authentication and Authorization

### 10.1 Authentication

-   Authenticate users through the backend.
-   Hash passwords using a suitable password-hashing algorithm.
-   Issue signed JWT access tokens after successful authentication.
-   Validate token signature, expiry and relevant claims.
-   Keep signing secrets outside source control.

### 10.2 Authorization

The backend shall enforce permissions for at least the following roles:

  -------------------------------------------------------------------------------
  Operation                Customer      Collector   Administrator        Partner
  ------------------ -------------- -------------- --------------- --------------
  Manage own profile            Yes            Yes    As permitted   As permitted

  Create item                   Yes             No    As permitted             No
  submission                                                       

  View own                      Yes             No             Yes             No
  submissions                                                      

  View assigned                  No            Yes             Yes             No
  collection                                                       

  Update assigned                No            Yes             Yes             No
  collection                                                       

  Configure                      No             No             Yes             No
  valuation rules                                                  

  Record                         No  As explicitly             Yes             No
  inspection/final                       permitted                 
  offer                                                            

  Approve own final             Yes             No              No             No
  offer                                                            

  Manage partner                 No             No             Yes             No
  records                                                          

  Confirm partner                No             No             Yes     If partner
  receipt                                                                login is
                                                                      implemented

  View all system                No             No             Yes             No
  records                                                          
  -------------------------------------------------------------------------------

Partner access is conditional on the team choosing to implement a
partner-facing account. If partners do not receive accounts in the
prototype, an administrator shall record partner receipt.

### 10.3 Security Controls

-   Apply least-privilege access.
-   Verify record ownership on the backend.
-   Validate all inputs.
-   Restrict upload types and sizes.
-   Store uploads outside public executable directories.
-   Use HTTPS in deployed environments.
-   Keep secrets in environment configuration.
-   Avoid logging passwords, tokens or sensitive personal data.
-   Use secure CORS configuration for the deployed frontend origin.

------------------------------------------------------------------------

## 11. API and Integration Requirements

### 11.1 API Versioning

Base path:

``` text
/api/v1/
```

### 11.2 Suggested Endpoint Groups

  ------------------------------------------------------------------------------------
  Method                  Endpoint                             Purpose
  ----------------------- ------------------------------------ -----------------------
  POST                    `/auth/register`                     Register user

  POST                    `/auth/login`                        Authenticate user

  GET                     `/auth/me`                           Retrieve authenticated
                                                               user

  GET                     `/items`                             List permitted item
                                                               submissions

  POST                    `/items`                             Create item submission

  GET                     `/items/{item_id}`                   Retrieve item details

  POST                    `/items/{item_id}/images`            Upload item images

  POST                    `/items/{item_id}/analyze`           Request image analysis

  GET                     `/items/{item_id}/predictions`       Retrieve predictions

  POST                    `/items/{item_id}/valuation`         Generate provisional
                                                               estimate

  GET                     `/items/{item_id}/offers`            Retrieve offers

  POST                    `/offers/{offer_id}/interest`        Confirm interest in
                                                               provisional offer

  POST                    `/collections`                       Create collection
                                                               request

  GET                     `/collections`                       List permitted
                                                               collection requests

  PATCH                   `/collections/{request_id}/status`   Update permitted
                                                               request status

  POST                    `/collections/{request_id}/assign`   Assign collector

  POST                    `/items/{item_id}/inspections`       Record physical
                                                               inspection

  POST                    `/items/{item_id}/final-offer`       Record final offer

  POST                    `/offers/{offer_id}/decision`        Record customer
                                                               approval or rejection

  POST                    `/items/{item_id}/handovers`         Create handover record

  GET                     `/items/{item_id}/handovers`         Retrieve handover
                                                               history

  GET                     `/partners`                          List permitted partner
                                                               records

  POST                    `/partners`                          Create partner record,
                                                               administrator only
  ------------------------------------------------------------------------------------

These endpoints are a proposed initial API contract. Request and
response schemas, status codes and permission rules shall be detailed in
the Backend API Specification. Endpoint names may be adjusted before
implementation, but the documented contract must remain consistent
across frontend and backend.

### 11.3 Response Format

A consistent response envelope is recommended:

``` json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {}
}
```

Error responses should provide a stable error code and safe message.
They should not expose internal stack traces.

### 11.4 Image Upload

Image upload endpoints shall use `multipart/form-data`. The backend
shall validate file content, size and image decoding before storing or
processing files.

------------------------------------------------------------------------

## 12. Environment and Configuration

### 12.1 Environment Separation

Maintain separate configurations for: - Local development. - Testing. -
Production or demonstration deployment.

### 12.2 Example Backend Environment Variables

``` env
APP_ENV=development
APP_SECRET_KEY=replace_with_secure_random_value
JWT_SECRET_KEY=replace_with_secure_random_value
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30

DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/ewaste_db

UPLOAD_DIR=./storage/uploads
MAX_UPLOAD_SIZE_MB=10

MODEL_PATH=./ml/model/model.pth
MODEL_VERSION=initial

FRONTEND_ORIGIN=http://localhost:5173
```

These are example variable names and development values only. Production
secrets must be generated securely and must not be committed to Git.

### 12.3 Example Frontend Environment Variables

``` env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Only public configuration belongs in frontend environment variables.
Never place database credentials, JWT signing secrets or private API
keys in frontend code.

------------------------------------------------------------------------

## 13. Development Standards

### 13.1 Version Control

-   Use Git for source control.
-   Keep frontend, backend and ML code organized in the agreed
    repository structure.
-   Use descriptive commit messages.
-   Do not commit `.env` files, passwords, tokens, private datasets or
    large model artifacts unless the team has explicitly chosen an
    appropriate artifact-storage strategy.
-   Maintain an `.env.example` with placeholder values.

### 13.2 Code Quality

-   Use consistent naming conventions.
-   Keep route handlers small and delegate business logic to services.
-   Use typed request and response schemas.
-   Avoid duplicating valuation or permission logic.
-   Document non-obvious decisions.
-   Add automated tests for important business rules.

### 13.3 Database Changes

-   Use migrations for schema changes.
-   Do not manually alter shared environments without recording the
    change.
-   Test migrations against a development database.
-   Preserve referential integrity.

### 13.4 AI/ML Reproducibility

-   Record dataset version or source.
-   Record preprocessing configuration.
-   Record model architecture and model version.
-   Record training configuration and evaluation metrics.
-   Keep test data separate from model training.
-   Preserve the class-label mapping used by the trained model.

------------------------------------------------------------------------

## 14. Testing Strategy

### 14.1 Frontend Tests

Verify: - Registration and login screens. - Form validation. -
Multi-image selection and preview. - Upload progress and error
display. - Role-specific navigation. - Offer and collection status
display. - Responsive behaviour.

### 14.2 Backend Unit Tests

Verify: - Authentication and token validation. - Role-based
permissions. - Item creation and ownership. - Image metadata
validation. - Valuation rule calculations. - Offer decision rules. -
Collection status transitions. - Inspection and final approval rules. -
Handover record creation.

### 14.3 Integration Tests

Verify: - Frontend-to-backend API communication. - Backend-to-PostgreSQL
persistence. - Backend-to-model inference. - Image storage and
retrieval. - Collection-to-handover workflow.

### 14.4 AI/ML Tests

Verify: - Image decoding and preprocessing. - Category output
validity. - Condition output validity. - Confidence and review
handling. - Model loading and inference failure handling. - Accuracy,
precision, recall and F1-score on held-out test data.

### 14.5 Security Tests

Verify: - Unauthenticated access is rejected. - Customers cannot access
other customers' private submissions. - Collectors cannot modify
unrelated assignments. - Administrative endpoints are protected. -
Invalid uploads are rejected. - Secrets are not returned in API
responses.

### 14.6 End-to-End Acceptance Scenario

1.  Customer registers and logs in.
2.  Customer submits an item with multiple images.
3.  Backend validates and stores the images.
4.  AI predicts category and visible condition.
5.  Valuation engine generates a provisional estimate.
6.  Customer confirms interest.
7.  Collection request is created and assigned.
8.  Collector records collection.
9.  Authorized person records physical inspection.
10. Final offer is issued.
11. Customer approves or rejects the final offer.
12. On approval, purchase and payment status are recorded.
13. Material is transferred to a partner.
14. Handover and receipt status are recorded.

The end-to-end test must also verify that the system does not complete
the purchase before customer approval.

------------------------------------------------------------------------

## 15. Deployment Requirements

### 15.1 Minimum Development Services

-   React development server.
-   FastAPI application server.
-   PostgreSQL database.
-   Local or controlled image storage.
-   AI model artifact.

### 15.2 Deployment Components

A deployment environment shall provide:

-   Frontend hosting.
-   Backend hosting.
-   PostgreSQL service.
-   Persistent image storage.
-   Model artifact storage.
-   Environment-variable configuration.
-   HTTPS for public deployment.
-   Database backup and recovery procedures.

### 15.3 Deployment Sequence

1.  Provision database and create application credentials.
2.  Configure backend environment variables.
3.  Apply database migrations.
4.  Install backend dependencies.
5.  Place the approved model artifact in the configured location.
6.  Start the FastAPI service.
7.  Configure frontend API base URL.
8.  Build and deploy the React application.
9.  Configure allowed frontend origins and HTTPS.
10. Run smoke tests for authentication, submission, prediction,
    valuation and collection workflows.

The hosting provider and production infrastructure are not selected in
this document.

------------------------------------------------------------------------

## 16. Technical Risks and Mitigations

  -----------------------------------------------------------------------
  Risk                                Technical mitigation
  ----------------------------------- -----------------------------------
  Dataset has inconsistent labels     Publish an annotation guide and
                                      review samples

  Class imbalance                     Measure class distribution and
                                      collect additional examples

  Images of one item leak across      Split by physical item identity
  splits                              

  Model performs poorly on real user  Test with representative
  images                              user-captured images

  Multi-image predictions conflict    Define and evaluate an item-level
                                      aggregation policy

  GPU memory is insufficient          Use smaller batches, lighter models
                                      or CPU inference

  Model inference fails               Return controlled errors and
                                      provide review path

  Pricing data is unavailable         Mark estimate unavailable or use an
                                      approved fallback rule

  Database schema changes break code  Use migrations and integration
                                      tests

  Unauthorized record access          Enforce ownership and role checks
                                      in backend services

  Image storage is exposed            Use controlled storage and
                                      authorized retrieval

  Map provider is unavailable         Keep core workflows independent of
                                      map rendering
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Technical Deliverables

  -----------------------------------------------------------------------
  Deliverable                         Description
  ----------------------------------- -----------------------------------
  Frontend source                     React application and role-specific
                                      screens

  Backend source                      FastAPI application and REST
                                      endpoints

  Database schema                     PostgreSQL tables, relationships
                                      and migrations

  AI/ML pipeline                      Dataset preparation, training,
                                      evaluation and inference code

  Model artifact                      Versioned trained model and label
                                      mapping

  Image storage module                Validated upload and controlled
                                      retrieval

  Valuation module                    Configurable provisional valuation
                                      rules

  API documentation                   OpenAPI specification and endpoint
                                      descriptions

  Test suite                          Unit, integration, security and
                                      end-to-end tests

  Deployment guide                    Environment configuration and
                                      deployment procedure
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 18. Open Technical Decisions

The following decisions require team confirmation before implementation
is finalized:

1.  JavaScript or TypeScript for React.
2.  CSS approach or component library.
3.  SQLAlchemy or SQLModel for database access.
4.  Local filesystem or object storage for uploaded images.
5.  Single multi-task model or separate category and condition models.
6.  Exact category list and annotation policy.
7.  Multi-image prediction aggregation method.
8.  Confidence threshold and manual-review process.
9.  Valuation formula, currency and pricing source.
10. Whether partner representatives will have direct accounts.
11. Whether payment is recorded only or processed through a gateway.
12. Hosting provider and production deployment topology.
13. Backup frequency and retention policy.

Each decision should be recorded before dependent implementation work
begins.

------------------------------------------------------------------------

## 19. References

1.  **Smart E-Waste Recycling and Collection System -- Zeroth Review**,
    BCS586, K. S. Institute of Technology.
2.  **BCS586 Synopsis -- Smart E-Waste Recycling and Collection
    System**, Department of Computer Science and Engineering, K. S.
    Institute of Technology.
3.  Product Requirements Document (PRD), Version 1.0.
4.  Software Requirements Specification (SRS), Version 1.0.

------------------------------------------------------------------------

## 20. Document Status

**Document:** Technical Requirements Document (TRD)\
**Project:** Smart E-Waste Recycling and Collection System\
**Version:** 1.0\
**Status:** Initial Draft -- Subject to Team and Guide Review

**Next Document:** Business Model Canvas (BMC)
