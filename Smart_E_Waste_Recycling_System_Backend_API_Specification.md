# Smart E-Waste Recycling and Collection System

## Document 08 -- Backend API Specification

**Project:** Smart E-Waste Recycling and Collection System\
**Document ID:** API-08\
**Version:** 1.0\
**Status:** Proposed API design\
**Backend:** Python FastAPI\
**Database:** PostgreSQL\
**Authentication:** JWT\
**Frontend:** React.js

------------------------------------------------------------------------

## 1. Purpose

This document specifies the proposed REST API for the Smart E-Waste
Recycling and Collection System. It defines the API conventions,
endpoint catalogue, request and response formats, access rules,
validation requirements, and workflow constraints needed to connect the
React frontend with the FastAPI backend.

The endpoints in this document are proposed implementation interfaces.
They are not endpoint definitions supplied by the project synopsis or
zeroth-review document.

## 2. Scope

The API supports the main project workflows:

-   User registration, authentication, and profile access.
-   E-waste item submission and multi-angle image upload.
-   AI-based category and visible-condition assessment.
-   Provisional valuation and customer decision.
-   Collection request creation and status tracking.
-   Physical inspection and final-offer approval.
-   Purchase, payment-record, and handover tracking.
-   Collector and authorized-partner operations.
-   Collector incentive records.

The API does not assume that a payment gateway, automated collector
assignment, or a production partner portal has already been implemented.
Such integrations require separate design and approval.

## 3. API conventions

### 3.1 Base path

All endpoints are grouped under the versioned base path:

`/api/v1`

Example:

`https://<host>/api/v1/items`

The deployment host is environment-specific and must be configured
outside the source code.

### 3.2 HTTP and data format

-   Use HTTPS outside local development.
-   Use standard HTTP methods: `GET`, `POST`, `PATCH`, and `DELETE`
    where deletion is permitted.
-   Use JSON for request and response bodies, except binary image-upload
    requests.
-   Use `Content-Type: application/json` for JSON requests.
-   Use `multipart/form-data` for image uploads.
-   Use UTF-8 encoding.

### 3.3 Identifiers and timestamps

-   Use UUID values for externally exposed resource identifiers.
-   Store timestamps in UTC.
-   Return timestamps in ISO 8601 format, preferably with a `Z` suffix.
-   Do not expose internal database implementation details.

### 3.4 Pagination

List endpoints should support:

  Parameter     Meaning                              Proposed default
  ------------- --------------------------------- -------------------
  `page`        Page number, starting at 1                          1
  `page_size`   Number of records per page                         20
  `sort_by`     Approved field used for sorting     Endpoint-specific
  `order`       `asc` or `desc`                                `desc`

Proposed paginated response:

``` json
{
  "items": [],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total_items": 0,
    "total_pages": 0
  }
}
```

### 3.5 Standard error response

Use a consistent error structure:

``` json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted data is invalid.",
    "details": [
      {
        "field": "category",
        "message": "A supported category is required."
      }
    ],
    "request_id": "request-identifier"
  }
}
```

Do not return stack traces, SQL statements, secrets, or internal
exception details to clients.

## 4. Authentication and roles

### 4.1 Proposed roles

  -----------------------------------------------------------------------
  Role                                Intended access
  ----------------------------------- -----------------------------------
  Customer                            Manage own profile and item
                                      submissions; review estimates;
                                      approve or reject final offers;
                                      view own collection, purchase,
                                      payment, and handover records

  Collector                           Manage collector profile; view
                                      assigned or permitted collection
                                      requests; update collection
                                      progress; view own incentive
                                      records

  Partner                             View permitted handover information
                                      and record receipt of transferred
                                      items, if a partner-facing workflow
                                      is implemented

  Admin                               Manage users, categories, pricing
                                      rules, partner records,
                                      assignments, and operational
                                      records
  -----------------------------------------------------------------------

Partner authentication and portal functionality are proposed extensions.
The source documents require connection with authorized recycling or
refurbishment partners but do not prescribe a partner login
implementation.

### 4.2 JWT usage

After successful login, the API returns an access token. Protected
requests send it in the HTTP authorization header:

`Authorization: Bearer <access_token>`

The backend must validate the token, its expiry, and the associated
user's active status. Role and resource-ownership checks must be
performed on the server for every protected operation.

A refresh-token endpoint is optional and should be implemented only if
the team adopts a refresh-token lifecycle.

## 5. Endpoint catalogue

All paths below are relative to `/api/v1`. These are proposed endpoint
names and behaviours.

### 5.1 Authentication

  ------------------------------------------------------------------------------
  Method            Endpoint           Purpose           Access
  ----------------- ------------------ ----------------- -----------------------
  POST              `/auth/register`   Register a user   Public

  POST              `/auth/login`      Authenticate and  Public
                                       issue JWT         

  POST              `/auth/refresh`    Issue a new       Authenticated/refresh
                                       access token, if  token
                                       refresh tokens    
                                       are adopted       

  POST              `/auth/logout`     Revoke a          Authenticated
                                       refresh-token     
                                       session, if       
                                       supported         

  GET               `/auth/me`         Return the        Authenticated
                                       current user's    
                                       profile summary   
  ------------------------------------------------------------------------------

**Registration request example**

``` json
{
  "full_name": "Example Customer",
  "email": "customer@example.com",
  "phone": "9876543210",
  "password": "Use-a-strong-password",
  "role": "customer"
}
```

Public registration should not allow a user to self-assign privileged
roles such as `admin`. Collector and partner roles should be granted
through an approved registration or administrative process.

**Login request**

``` json
{
  "email": "customer@example.com",
  "password": "Use-a-strong-password"
}
```

**Login response example**

``` json
{
  "access_token": "<jwt-access-token>",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": "uuid",
    "full_name": "Example Customer",
    "role": "customer"
  }
}
```

The example expiry is illustrative; the actual token lifetime must be
configured.

### 5.2 User and profile management

  -------------------------------------------------------------------------------------
  Method            Endpoint                        Purpose           Access
  ----------------- ------------------------------- ----------------- -----------------
  GET               `/users/me`                     Retrieve own      Authenticated
                                                    profile           

  PATCH             `/users/me`                     Update permitted  Authenticated
                                                    profile fields    

  GET               `/collectors/me/profile`        Retrieve          Collector
                                                    collector profile 

  PUT               `/collectors/me/profile`        Create or update  Collector
                                                    collector profile 

  GET               `/partners`                     List              Authenticated,
                                                    active/eligible   subject to policy
                                                    partners          

  GET               `/partners/{partner_id}`        Retrieve          Authenticated,
                                                    permitted partner subject to policy
                                                    details           

  POST              `/admin/users/{user_id}/role`   Change a user's   Admin
                                                    role              
  -------------------------------------------------------------------------------------

Users must not be able to update their own role through the general
profile endpoint. Sensitive profile fields must be validated and
access-controlled.

### 5.3 Item submission

  --------------------------------------------------------------------------------------------
  Method            Endpoint                               Purpose           Access
  ----------------- -------------------------------------- ----------------- -----------------
  POST              `/items`                               Create an e-waste Customer
                                                           item submission   

  GET               `/items`                               List items        Authenticated
                                                           visible to the    
                                                           current user      

  GET               `/items/{item_id}`                     Retrieve item     Owner or
                                                           details           permitted
                                                                             operational role

  PATCH             `/items/{item_id}`                     Update permitted  Owner, subject to
                                                           item details      item status

  POST              `/items/{item_id}/images`              Upload an item    Item owner
                                                           image             

  GET               `/items/{item_id}/images`              List image        Owner or
                                                           metadata          permitted
                                                                             operational role

  DELETE            `/items/{item_id}/images/{image_id}`   Remove an image   Item owner
                                                           where workflow    
                                                           rules permit      
  --------------------------------------------------------------------------------------------

**Create item request example**

``` json
{
  "title": "Used laptop",
  "category": "computer",
  "brand": "Example Brand",
  "model": "Example Model",
  "description": "Used laptop with visible scratches.",
  "reported_weight_kg": 1.8,
  "pickup_address": {
    "line1": "Example address",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postal_code": "560001",
    "country": "India"
  }
}
```

The category values shown are examples. The backend should validate
categories against the configured category list. Weight is optional and
should be required only for item types or workflows where it is
relevant.

**Image upload**

`POST /items/{item_id}/images`

Use `multipart/form-data` with an image file and optional metadata such
as the view angle. The API should validate file type, file size, image
readability, and ownership before storing the image.

Example successful response:

``` json
{
  "id": "image-uuid",
  "item_id": "item-uuid",
  "file_name": "front-view.jpg",
  "view_label": "front",
  "uploaded_at": "2026-11-19T10:00:00Z"
}
```

Store the file in configured file or object storage and retain its
metadata in the database. Do not store untrusted file paths supplied
directly by the client.

### 5.4 AI assessment

  ---------------------------------------------------------------------------------------------
  Method            Endpoint                                Purpose           Access
  ----------------- --------------------------------------- ----------------- -----------------
  POST              `/items/{item_id}/assessments`          Request AI        Owner or
                                                            assessment of     permitted service
                                                            submitted images  role

  GET               `/items/{item_id}/assessments`          List assessment   Owner or
                                                            history           permitted
                                                                              operational role

  GET               `/items/{item_id}/assessments/latest`   Retrieve latest   Owner or
                                                            assessment        permitted
                                                                              operational role
  ---------------------------------------------------------------------------------------------

**Assessment request example**

``` json
{
  "image_ids": [
    "image-uuid-1",
    "image-uuid-2"
  ]
}
```

**Assessment response example**

``` json
{
  "id": "assessment-uuid",
  "item_id": "item-uuid",
  "predicted_category": "computer",
  "visible_condition": "mild",
  "confidence": 0.87,
  "model_version": "model-version",
  "review_required": false,
  "created_at": "2026-11-19T10:10:00Z"
}
```

The confidence value is illustrative, not a claimed model result. The
API must support a low-confidence or uncertain outcome that can be
routed for manual review. An image-based assessment describes visible
characteristics; it must not be treated as proof that the device is
functional or internally undamaged.

### 5.5 Provisional valuation

  --------------------------------------------------------------------------------------------
  Method            Endpoint                               Purpose           Access
  ----------------- -------------------------------------- ----------------- -----------------
  POST              `/items/{item_id}/valuations`          Generate a        Owner or
                                                           provisional       permitted service
                                                           estimate          role

  GET               `/items/{item_id}/valuations`          Retrieve          Owner or
                                                           valuation history permitted
                                                                             operational role

  GET               `/items/{item_id}/valuations/latest`   Retrieve latest   Owner or
                                                           provisional       permitted
                                                           estimate          operational role
  --------------------------------------------------------------------------------------------

**Valuation request example**

``` json
{
  "assessment_id": "assessment-uuid",
  "additional_details": {
    "model": "Example Model",
    "reported_weight_kg": 1.8
  }
}
```

**Valuation response example**

``` json
{
  "id": "valuation-uuid",
  "item_id": "item-uuid",
  "estimated_min": 1200,
  "estimated_max": 1800,
  "currency": "INR",
  "valuation_type": "provisional",
  "basis": [
    "category",
    "visible_condition",
    "configured_pricing_rules"
  ],
  "created_at": "2026-11-19T10:15:00Z"
}
```

The values are illustrative only. The actual valuation method and ranges
must come from configured rules and documented pricing references. The
estimate must be labelled provisional and must not be represented as a
guaranteed purchase price.

### 5.6 Customer interest and collection requests

  ----------------------------------------------------------------------------------------------------
  Method            Endpoint                                     Purpose             Access
  ----------------- -------------------------------------------- ------------------- -----------------
  POST              `/items/{item_id}/interest`                  Record customer     Item owner
                                                                 interest after      
                                                                 reviewing the       
                                                                 estimate            

  POST              `/collection-requests`                       Create a            Customer
                                                                 pickup/collection   
                                                                 request             

  GET               `/collection-requests`                       List requests       Authenticated
                                                                 visible to the      
                                                                 current user        

  GET               `/collection-requests/{request_id}`          Retrieve request    Owner or
                                                                 details             permitted
                                                                                     operational role

  PATCH             `/collection-requests/{request_id}/status`   Update permitted    Assigned
                                                                 collection status   collector or
                                                                                     admin

  POST              `/collection-requests/{request_id}/assign`   Assign a collector  Admin or
                                                                                     authorized
                                                                                     operator
  ----------------------------------------------------------------------------------------------------

**Record customer interest**

``` json
{
  "valuation_id": "valuation-uuid",
  "decision": "interested"
}
```

**Create collection request**

``` json
{
  "item_id": "item-uuid",
  "preferred_date": "2026-11-22",
  "preferred_time_slot": "10:00-13:00",
  "address_id": "address-uuid",
  "customer_note": "Please call before arriving."
}
```

The system should verify that the customer owns the item and has
expressed interest before accepting the collection request. Collector
assignment may be manual in the initial prototype; automated assignment
is not assumed.

### 5.7 Physical inspection and final offer

  ---------------------------------------------------------------------------------------------------
  Method            Endpoint                                  Purpose           Access
  ----------------- ----------------------------------------- ----------------- ---------------------
  POST              `/items/{item_id}/inspections`            Record physical   Authorized
                                                              inspection        inspector/collector

  GET               `/items/{item_id}/inspections`            Retrieve          Owner or permitted
                                                              inspection        operational role
                                                              history           

  POST              `/items/{item_id}/final-offer`            Create a final    Authorized operator
                                                              offer based on    
                                                              inspection        

  POST              `/items/{item_id}/final-offer/decision`   Customer accepts  Item owner
                                                              or rejects final  
                                                              offer             
  ---------------------------------------------------------------------------------------------------

**Inspection request example**

``` json
{
  "visible_condition_confirmed": "damaged",
  "functionality_status": "not_tested",
  "inspection_notes": "External casing is cracked.",
  "inspected_at": "2026-11-22T11:30:00Z"
}
```

`functionality_status` is an operational inspection field. Its allowed
values and testing procedure must be finalized by the team. An image
classification result must not populate a confirmed functionality
status.

**Create final offer**

``` json
{
  "inspection_id": "inspection-uuid",
  "final_amount": 1350,
  "currency": "INR",
  "notes": "Final amount after physical inspection."
}
```

**Customer decision**

``` json
{
  "decision": "accepted"
}
```

Allowed decisions should include `accepted` and `rejected`. The backend
must record the decision, user, and timestamp. A purchase must not be
completed unless a physical inspection has been recorded and the
customer has accepted the final offer.

### 5.8 Purchase and payment records

  -------------------------------------------------------------------------------------------
  Method            Endpoint                              Purpose           Access
  ----------------- ------------------------------------- ----------------- -----------------
  GET               `/items/{item_id}/purchase`           Retrieve purchase Owner or
                                                          record for an     permitted
                                                          item              operational role

  GET               `/purchases/{purchase_id}`            Retrieve purchase Parties or admin
                                                          details           

  POST              `/purchases/{purchase_id}/payments`   Record or         Authorized
                                                          initiate a        payment
                                                          payment workflow  role/service

  GET               `/purchases/{purchase_id}/payments`   Retrieve payment  Parties or admin
                                                          records           
  -------------------------------------------------------------------------------------------

**Payment record request example**

``` json
{
  "amount": 1350,
  "currency": "INR",
  "payment_method": "upi",
  "reference": "payment-reference"
}
```

This endpoint describes a proposed payment-record interface. It does not
imply that a payment gateway has been selected or integrated. If a
gateway is added, payment status must be updated only after server-side
verification with the provider. Never trust a client-submitted
payment-success flag.

### 5.9 Handover and partner receipt

  --------------------------------------------------------------------------------------------
  Method            Endpoint                             Purpose             Access
  ----------------- ------------------------------------ ------------------- -----------------
  POST              `/items/{item_id}/handovers`         Create a handover   Authorized
                                                         record              collector/admin

  GET               `/items/{item_id}/handovers`         Retrieve handover   Owner or
                                                         history             permitted
                                                                             operational role

  GET               `/handovers/{handover_id}`           Retrieve a handover Permitted
                                                         record              operational role

  PATCH             `/handovers/{handover_id}/receive`   Record              Authorized
                                                         receiving-partner   partner/admin
                                                         confirmation        
  --------------------------------------------------------------------------------------------

**Create handover request example**

``` json
{
  "partner_id": "partner-uuid",
  "handover_date": "2026-11-23T12:00:00Z",
  "material_summary": "One used laptop",
  "notes": "Transferred for authorized processing."
}
```

**Partner receipt example**

``` json
{
  "received": true,
  "received_at": "2026-11-23T12:30:00Z",
  "condition_on_receipt": "as_recorded",
  "notes": "Item received."
}
```

The API should preserve who transferred and received the item, the
relevant timestamps, and the associated item and partner identifiers.
This supports the project's traceability objective.

### 5.10 Collector incentives

  -----------------------------------------------------------------------------------------------------
  Method            Endpoint                                        Purpose           Access
  ----------------- ----------------------------------------------- ----------------- -----------------
  GET               `/collectors/me/incentives`                     List the current  Collector
                                                                    collector's       
                                                                    incentive records 

  GET               `/collectors/me/incentives/summary`             Retrieve a        Collector
                                                                    summary of        
                                                                    recorded          
                                                                    incentives        

  POST              `/admin/collectors/{collector_id}/incentives`   Record an         Admin
                                                                    approved          
                                                                    incentive         
  -----------------------------------------------------------------------------------------------------

Incentive calculation rules, payment arrangements, and eligibility
criteria must be finalized separately. The API should not imply that an
incentive has been paid merely because a record has been created.

### 5.11 Administrative configuration

  ----------------------------------------------------------------------------------------
  Method            Endpoint                           Purpose           Access
  ----------------- ---------------------------------- ----------------- -----------------
  GET               `/admin/categories`                List configured   Admin
                                                       item categories   

  POST              `/admin/categories`                Add a category    Admin

  GET               `/admin/pricing-rules`             List valuation    Admin
                                                       rules             

  POST              `/admin/pricing-rules`             Create a          Admin
                                                       valuation rule    

  PATCH             `/admin/pricing-rules/{rule_id}`   Update a          Admin
                                                       valuation rule    

  GET               `/admin/partners`                  Manage partner    Admin
                                                       records           

  POST              `/admin/partners`                  Create a partner  Admin
                                                       record            
  ----------------------------------------------------------------------------------------

Changes to pricing rules should be auditable. Historical valuations
should retain the rule/version information used when the estimate was
generated.

## 6. Role-based access matrix

The following is a proposed minimum access policy. Apply resource
ownership checks in addition to role checks.

  -------------------------------------------------------------------------------------
  Resource/action          Customer            Collector         Partner          Admin
  ------------------ -------------- -------------------- --------------- --------------
  Manage own profile            Yes                  Yes      If enabled            Yes

  Create item                   Yes                   No              No    Operational
  submission                                                                   override

  View own item                 Yes           No, unless      No, unless            Yes
                                      assigned/permitted       permitted 

  Upload item images       Own item                   No              No   Support role

  Request AI               Own item   Permitted workflow              No            Yes
  assessment                                        only                 

  View provisional         Own item   Permitted workflow              No            Yes
  valuation                                         only                 

  Create collection             Yes                   No              No            Yes
  request                                                                

  Update assigned                No                  Yes              No            Yes
  collection status                                                      

  Record physical                No        If authorized              No            Yes
  inspection                                                             

  Accept/reject            Own item                   No              No             No
  final offer                                                            

  View                          Own           Limited if              No            Yes
  purchase/payment      transaction        operationally                 
  record                                        required                 

  Create handover                No        If authorized              No            Yes

  Confirm partner                No                   No   Own/permitted            Yes
  receipt                                                       handover 

  View own                       No                  Yes              No            Yes
  incentives                                                             

  Manage pricing                 No                   No              No            Yes
  rules                                                                  
  -------------------------------------------------------------------------------------

## 7. Workflow and state-transition rules

The backend must enforce valid state transitions. The following statuses
are proposed and should be reconciled with the status fields in the
database design before implementation.

### 7.1 Item and valuation workflow

1.  Customer creates an item submission.
2.  Customer uploads the required multi-angle images and item details.
3.  Backend validates the submission and makes it eligible for
    assessment.
4.  AI assessment returns a category, visible-condition result,
    confidence, and review flag.
5.  Low-confidence or unsuitable results are flagged for manual review.
6.  Valuation service generates a provisional estimate using configured
    rules and available references.
7.  Customer reviews the estimate and records interest or declines to
    proceed.

### 7.2 Collection and purchase workflow

1.  An interested customer creates a collection request.
2.  The request is assigned to a collector through the configured
    process.
3.  The collector records pickup/collection progress.
4.  Physical inspection is recorded.
5.  An authorized operator creates the final offer.
6.  Customer accepts or rejects the final offer.
7.  Only after acceptance may the purchase proceed to completion.
8.  Payment and item handover records are updated through their
    authorized workflows.
9.  Receiving partner confirms receipt where partner handover is part of
    the workflow.

### 7.3 Suggested status values

  -----------------------------------------------------------------------
  Entity                              Suggested statuses
  ----------------------------------- -----------------------------------
  Item                                `draft`, `submitted`,
                                      `assessment_pending`, `assessed`,
                                      `under_review`, `valuation_ready`,
                                      `closed`

  Assessment                          `pending`, `completed`,
                                      `review_required`, `failed`

  Collection request                  `requested`, `assigned`,
                                      `accepted`, `scheduled`,
                                      `picked_up`, `completed`,
                                      `cancelled`

  Inspection                          `pending`, `completed`,
                                      `requires_follow_up`

  Final offer                         `pending_customer_decision`,
                                      `accepted`, `rejected`, `expired`

  Purchase                            `pending`, `approved`, `completed`,
                                      `cancelled`

  Payment                             `pending`, `processing`,
                                      `successful`, `failed`, `refunded`

  Handover                            `pending`, `transferred`,
                                      `received`, `disputed`
  -----------------------------------------------------------------------

These are proposed API-level values. The final values must match the
database constraints and actual workflow implementation.

## 8. Validation and business rules

1.  Validate all required fields, formats, lengths, and enumerated
    values on the server.
2.  Verify that the authenticated user owns the item before allowing
    customer operations on it.
3.  Verify collector assignment or explicit operational permission
    before allowing collection updates.
4.  Verify partner authorization before allowing receipt confirmation.
5.  Restrict image uploads to approved formats and configured size
    limits.
6.  Reject corrupt, unreadable, or unsupported image files.
7.  Require sufficient image and item information before assessment.
8.  Record model version, assessment output, confidence, and review
    status.
9.  Do not treat image-derived visible condition as proof of device
    functionality.
10. Label AI-derived valuation as provisional.
11. Record the basis and rule version for each valuation.
12. Require physical inspection before creating a valid final offer.
13. Require explicit customer acceptance before completing a purchase.
14. Prevent duplicate or conflicting transitions where a request has
    already been completed or cancelled.
15. Use database transactions for operations that update multiple
    related records.
16. Record audit information for important changes, including offer
    decisions, status changes, payment updates, and handovers.

## 9. Security requirements

-   Enforce HTTPS in deployed environments.
-   Hash passwords using a suitable password-hashing algorithm; never
    store plaintext passwords.
-   Keep JWT signing secrets and database credentials in environment
    variables or a secret manager.
-   Apply role-based authorization and record-level ownership checks.
-   Validate and sanitize user-controlled input.
-   Restrict upload types and sizes; generate storage names on the
    server.
-   Rate-limit authentication and other abuse-prone endpoints.
-   Avoid exposing private addresses, phone numbers, or item information
    to unauthorized users.
-   Do not log passwords, access tokens, or other secrets.
-   Use parameterized database access through the selected ORM or
    database layer.
-   Apply CORS restrictions to approved frontend origins.
-   Maintain audit logs for sensitive operational actions.

## 10. Suggested FastAPI project organization

``` text
backend/
├── app/
│   ├── main.py
│   ├── core/
│   │   ├── config.py
│   │   ├── security.py
│   │   └── permissions.py
│   ├── api/
│   │   └── v1/
│   │       ├── router.py
│   │       └── endpoints/
│   │           ├── auth.py
│   │           ├── users.py
│   │           ├── items.py
│   │           ├── images.py
│   │           ├── assessments.py
│   │           ├── valuations.py
│   │           ├── collections.py
│   │           ├── inspections.py
│   │           ├── purchases.py
│   │           ├── payments.py
│   │           ├── handovers.py
│   │           └── admin.py
│   ├── models/
│   ├── schemas/
│   ├── services/
│   │   ├── image_service.py
│   │   ├── assessment_service.py
│   │   ├── valuation_service.py
│   │   └── collection_service.py
│   ├── repositories/
│   └── db/
│       ├── session.py
│       └── migrations/
└── tests/
```

This is a suggested organization, not a required framework structure.
Keep HTTP route handling separate from business logic, database
operations, and AI/ML inference.

## 11. API documentation and testing

FastAPI can expose interactive API documentation from the application's
OpenAPI schema. The development team should:

-   Add request and response schemas for every implemented endpoint.
-   Document authentication requirements and role restrictions.
-   Include validation constraints and representative error responses.
-   Test successful and unsuccessful requests.
-   Test unauthorized and cross-user access attempts.
-   Test invalid state transitions and duplicate requests.
-   Test image upload validation and assessment failure handling.
-   Test that final purchase completion is blocked until inspection and
    customer acceptance are recorded.
-   Test that valuation responses are clearly provisional.
-   Verify API/database consistency for collection, payment, and
    handover records.

## 12. Common HTTP status codes

  -----------------------------------------------------------------------
                                    Status Use
  ---------------------------------------- ------------------------------
                                  `200 OK` Successful retrieval or update

                             `201 Created` Resource successfully created

                            `202 Accepted` Asynchronous assessment or
                                           processing accepted

                          `204 No Content` Successful operation with no
                                           response body

                         `400 Bad Request` Invalid request or workflow
                                           transition

                        `401 Unauthorized` Missing, invalid, or expired
                                           authentication

                           `403 Forbidden` Authenticated user lacks
                                           permission

                           `404 Not Found` Resource does not exist or is
                                           not visible to the caller

                            `409 Conflict` Duplicate operation or
                                           conflicting resource state

                   `413 Content Too Large` Uploaded file exceeds
                                           configured limit

              `415 Unsupported Media Type` Unsupported upload format

                `422 Unprocessable Entity` Request validation failure

                   `429 Too Many Requests` Rate limit exceeded

               `500 Internal Server Error` Unexpected server failure

                 `503 Service Unavailable` Required service temporarily
                                           unavailable
  -----------------------------------------------------------------------

Do not use a success status when an asynchronous task has merely been
queued and not completed; return a response that clearly communicates
its processing state.

## 13. Open decisions before implementation

The team must confirm the following before treating this specification
as final:

1.  Whether refresh tokens and server-side logout/revocation are
    required.
2.  Whether collectors and partners use separate login portals or a
    common role-based application.
3.  Whether collector assignment is manual or automated.
4.  Which image storage mechanism will be used.
5.  Whether AI assessment runs synchronously or through a background
    task queue.
6.  The final category and visible-condition enumeration values.
7.  The pricing-rule format, price reference sources, and rule-version
    strategy.
8.  The inspection fields and the process for testing device
    functionality.
9.  Whether a payment gateway will be integrated or payment records will
    be maintained manually for the prototype.
10. Whether partner receipt confirmation is performed through a partner
    account or by an administrator.
11. The final status values and permitted transitions for each database
    entity.
12. Whether address data is stored as a reusable user address or
    embedded in a collection request.

## 14. Source alignment and implementation status

The project source documents establish the required capabilities and
overall workflow: multi-angle image submission, category identification,
provisional valuation, customer purchase interest, pickup, physical
inspection, final-offer approval, collector participation, and transfer
to authorized recycling or refurbishment partners.

The source documents do not prescribe these REST endpoint paths, JSON
payloads, JWT configuration, role matrix, or FastAPI folder structure.
Those elements are proposed technical designs based on the team's
selected implementation stack and the preceding database design
document.

The source material also does not identify a fixed image dataset or
validated pricing source. API responses must therefore preserve the
provisional nature of AI estimates and must not imply that model
accuracy, market price accuracy, payment integration, or partner
integration has already been demonstrated.

------------------------------------------------------------------------

**End of Document 08 -- Backend API Specification**
