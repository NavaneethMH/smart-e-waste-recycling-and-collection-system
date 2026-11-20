# Smart E-Waste Recycling and Collection System

## Document 05 -- Application Flow (AppFlow)

**Project:** Smart E-Waste Recycling and Collection System\
**Course:** BCS586 -- Mini Project\
**Batch:** 2027_CSE_23\
**Institution:** K. S. Institute of Technology\
**Guide:** Mr. Prashanth H S

------------------------------------------------------------------------

## 1. Purpose

This document describes the movement of users and e-waste records
through the proposed web application. It covers the customer submission
and purchase journey, collector operations, and downstream handover to
authorized recycling or refurbishment partners.

The flow follows the project synopsis and Zeroth Review. Where the
source documents do not specify a detailed screen, decision, or
operational rule, it is identified as an implementation detail to be
finalized by the team.

## 2. User Roles

  -----------------------------------------------------------------------
  User role                           Main activities
  ----------------------------------- -----------------------------------
  Customer                            Submit e-waste details and images,
                                      view category and provisional
                                      estimate, confirm interest,
                                      schedule collection, and approve or
                                      reject the final inspected offer.

  Informal collector                  Register, view or manage collection
                                      requests, record collected
                                      materials, and record
                                      transfer/handover details.

  Authorized recycling/refurbishment  Receive transferred e-waste and
  partner                             have the receiving handover
                                      recorded.

  Administrator / system operator     Support platform operations and
                                      manage records or exceptions as
                                      required by the implementation. The
                                      exact administrative permissions
                                      are to be finalized.
  -----------------------------------------------------------------------

## 3. High-Level Application Flow

``` mermaid
flowchart TD
    A([Open web application]) --> B{User role}
    B -->|Customer| C[Customer registration / login]
    B -->|Collector| D[Collector registration / login]
    B -->|Partner| E[Partner access / receiving workflow]

    C --> F[Submit item details and multi-angle images]
    F --> G[Image quality check and preprocessing]
    G --> H[Predict e-waste category and visible condition]
    H --> I[Generate provisional estimate using configured rules and available pricing data]
    I --> J{Customer interested?}
    J -->|No| K[Close or retain submission according to application policy]
    J -->|Yes| L[Create collection request and coordinate pickup]
    L --> M[Physical inspection]
    M --> N[Present final offer]
    N --> O{Customer approves?}
    O -->|No| P[Do not complete purchase; record outcome]
    O -->|Yes| Q[Complete purchase and collection]
    Q --> R[Record payment and handover details]
    R --> S[Transfer to authorized recycling / refurbishment partner]
    S --> T[Record receiving partner and transfer status]
    D --> U[Manage collection requests]
    U --> L
    E --> V[Receive transferred item]
    V --> T
```

**Important:** The AI-generated estimate is provisional. It does not
establish whether a device is functional or confirm its final purchase
value. Physical inspection and customer approval are required before
purchase completion.

## 4. Customer Application Flow

### 4.1 Customer Registration and Access

1.  Customer opens the web application.
2.  Customer registers or logs in.
3.  Customer accesses the item-submission functionality.

The synopsis establishes customer-facing submission and collection
workflows but does not prescribe a specific authentication mechanism or
screen design.

### 4.2 Submit E-Waste Item

1.  Customer selects the option to submit an e-waste item.
2.  Customer enters the item details requested by the application.
3.  Customer uploads multiple photographs of the same item.
4.  The image set should include whole-device views and close-up
    photographs where relevant.
5.  The application checks image quality before sending images for
    prediction.
6.  The application submits the item details and images for
    identification and valuation.

The project documents identify common categories such as phones,
computers, TVs, cables, and appliances. The exact supported category
list for the first prototype must be finalized by the team.

### 4.3 Image Identification and Provisional Valuation

1.  The image-processing pipeline preprocesses the uploaded images.
2.  The classification model predicts the e-waste category.
3.  The system assesses visible condition and damage indicators.
4.  The valuation module uses the predicted category, visible condition,
    available item details, and configured pricing references.
5.  The system generates a provisional estimate.
6.  The application displays the predicted category and provisional
    estimate to the customer.

**Decision: Is the prediction sufficiently reliable?**

-   If the prediction is uncertain or has low confidence, the case may
    be flagged for manual review.
-   If the image quality is inadequate, the application should request
    clearer images or follow the team's defined review process.
-   The system must not treat image predictions as confirmation of
    internal damage or device functionality.

### 4.4 Customer Reviews the Estimate

1.  Customer reviews the item category and provisional estimate.
2.  Customer decides whether to proceed.

**Decision: Does the customer confirm interest?**

-   **No:** The purchase workflow does not proceed. The submission may
    be retained or closed according to the application's
    record-retention policy.
-   **Yes:** The system creates or advances a collection request and
    proceeds to pickup coordination.

### 4.5 Pickup, Inspection, and Final Offer

1.  The collection request is made available for coordination.
2.  A collector or collection partner coordinates the pickup.
3.  The item is physically inspected.
4.  The final offer is determined using the inspection outcome and
    applicable pricing rules.
5.  The final offer is presented to the customer.

**Decision: Does the customer approve the final offer?**

-   **No:** The purchase is not completed. The outcome should be
    recorded; return, cancellation, or further handling rules must be
    defined by the team.
-   **Yes:** The purchase and collection can be completed.

### 4.6 Purchase Completion and Handover

1.  Record the agreed final value.
2.  Record the collection status.
3.  Record payment status.
4.  Record the handover details.
5.  Identify the receiving authorized recycling or refurbishment
    partner.
6.  Update the transfer status when the receiving handover is recorded.

The project documents call for recording the agreed value, collection
status, receiving partner, payment/incentive status, and digital
handover records.

## 5. Informal Collector Application Flow

### 5.1 Collector Registration

1.  Collector opens the web application.
2.  Collector completes the registration process.
3.  Collector accesses the collector workflow after the application's
    access checks.

The exact identity verification and approval process is not specified in
the source documents and must be decided during implementation.

### 5.2 Collection Request Management

1.  Collector views or manages available collection requests.
2.  Collector coordinates or records pickup assignment.
3.  Collector records the collected item or material.
4.  Collector updates the collection status.
5.  Collector records the transfer or handover to the appropriate
    downstream partner.
6.  The system maintains the relevant handover and incentive records.

The synopsis and Zeroth Review specify collector registration,
collection-request management, recording collected materials, transfer
tracking, and transparent incentive mechanisms. The exact assignment
algorithm and incentive formula are not specified.

### 5.3 Collector Flow Diagram

``` mermaid
flowchart TD
    A([Open collector portal]) --> B[Register / log in]
    B --> C[Access collection requests]
    C --> D[View request details]
    D --> E[Coordinate or record pickup]
    E --> F[Collect item]
    F --> G[Record collected material and status]
    G --> H[Coordinate transfer to appropriate partner]
    H --> I[Record handover]
    I --> J[Update transfer and incentive status]
    J --> K([Collection record updated])
```

## 6. Authorized Partner Receiving Flow

The project documents specify transfer to authorized recycling or
refurbishment partners and recording the receiving partner. The
following is the minimal receiving flow implied by that requirement:

1.  The collected item is routed to an appropriate authorized partner.
2.  The partner receives the item.
3.  The receiving handover is recorded.
4.  The platform updates the transfer record with the receiving partner
    and relevant status.

A partner portal, partner-side account approval, acceptance/rejection
process, and detailed material-processing records are not explicitly
defined in the source documents. These should be treated as design
decisions rather than confirmed requirements.

## 7. End-to-End Workflow Statuses

The following statuses are a proposed implementation aid to represent
the source workflow. They are not a verbatim status list from the
synopsis.

  -----------------------------------------------------------------------
  Suggested status                    Meaning
  ----------------------------------- -----------------------------------
  Draft                               Customer has started entering an
                                      item submission but has not
                                      submitted it.

  Submitted                           Item details and images have been
                                      submitted.

  Image Review                        Images are being checked or the
                                      prediction is under review.

  Estimate Generated                  Category and provisional estimate
                                      are available.

  Manual Review                       Prediction or submission requires
                                      human review.

  Awaiting Customer Decision          Customer is reviewing the
                                      provisional estimate.

  Collection Requested                Customer has confirmed interest and
                                      a collection request exists.

  Pickup Coordinated                  Pickup has been coordinated.

  Collected                           Collector has recorded collection
                                      of the item.

  Inspection Pending                  Physical inspection is pending.

  Final Offer Issued                  Final inspected offer has been
                                      presented to the customer.

  Awaiting Final Approval             Customer decision on the final
                                      offer is pending.

  Purchase Completed                  Customer approved the final offer
                                      and purchase was completed.

  Transfer Pending                    Transfer to the receiving partner
                                      is pending.

  Handed Over                         Receiving handover has been
                                      recorded.

  Closed -- Not Proceeding            Submission or purchase did not
                                      proceed.
  -----------------------------------------------------------------------

The team should define permitted transitions and cancellation rules
before implementation. In particular, a record must not be marked as
purchase-completed merely because an image-based estimate was generated.

## 8. Decision Points and Exception Handling

  -----------------------------------------------------------------------
  Situation                           Expected application behaviour
  ----------------------------------- -----------------------------------
  Image quality is insufficient       Request clearer images or route the
                                      submission for manual review.

  Model prediction is uncertain       Flag the case for manual review
                                      rather than presenting an
                                      unsupported certainty.

  No usable pricing reference is      Do not fabricate a guaranteed
  available                           price; apply only a documented
                                      fallback or mark the estimate
                                      unavailable for review.

  Customer declines the provisional   Do not create a confirmed purchase;
  estimate                            retain or close the submission
                                      according to policy.

  Physical inspection changes the     Present the inspected final offer
  estimated value                     to the customer for approval.

  Customer rejects the final offer    Do not complete the purchase;
                                      record the decision and apply the
                                      team's defined next step.

  Pickup or transfer is not completed Keep the record in an appropriate
                                      pending or exception state and
                                      retain the status history.

  Receiving partner is not yet        Do not mark the downstream handover
  recorded                            as complete.
  -----------------------------------------------------------------------

The source documents explicitly support manual review for uncertain
predictions, physical inspection before final valuation, customer
approval, and recording of collection and receiving-partner details.
Specific retry limits, cancellation windows, refund rules, and dispute
procedures remain to be defined.

## 9. Application Navigation Structure

A possible navigation structure for the responsive web application is:

``` text
Smart E-Waste Recycling and Collection System
|
+-- Public
|   +-- Home
|   +-- About the System
|   +-- Login
|   +-- Registration
|
+-- Customer
|   +-- Dashboard
|   +-- Submit E-Waste
|   +-- My Submissions
|   +-- View Estimate
|   +-- Collection Requests
|   +-- Final Offer and Approval
|   +-- Handover / Status Tracking
|
+-- Collector
|   +-- Collector Dashboard
|   +-- Registration / Profile
|   +-- Collection Requests
|   +-- Pickup and Item Records
|   +-- Handover Records
|   +-- Incentive Status
|
+-- Partner / Receiving Workflow
|   +-- Incoming Handover
|   +-- Received Item Records
|
+-- Operations / Administration
    +-- Submission Review
    +-- Manual Review Queue
    +-- Collection Monitoring
    +-- Partner and Handover Records
```

This is a proposed navigation outline, not a claim that every listed
page is already implemented or mandatory in the submitted synopsis.

## 10. Key Data Passed Between Stages

  -----------------------------------------------------------------------
  Stage                               Data needed by the next stage
  ----------------------------------- -----------------------------------
  Customer submission                 Customer reference, item details,
                                      image references, submission time.

  Image analysis                      Predicted category,
                                      visible-condition assessment,
                                      confidence/review indicator.

  Valuation                           Category, condition, available
                                      specifications, relevant
                                      quantity/weight where applicable,
                                      pricing-rule reference, provisional
                                      estimate.

  Customer decision                   Customer's confirmation or decision
                                      not to proceed.

  Collection coordination             Collection request, pickup details,
                                      assigned/recorded collector,
                                      collection status.

  Physical inspection                 Inspection outcome and inspected
                                      condition.

  Final offer                         Final offered value and customer
                                      approval decision.

  Purchase completion                 Agreed value, payment status,
                                      collection status.

  Partner handover                    Receiving partner, handover
                                      details, transfer status, timestamp
                                      or other audit information.

  Collector incentives                Relevant collection/transfer record
                                      and incentive status.
  -----------------------------------------------------------------------

The exact database fields and relationships are defined separately in
the Database Design / Backend Schema document.

## 11. Important Workflow Rules

1.  Image-based category and condition predictions support a
    **provisional** estimate only.
2.  Photographs cannot reliably establish internal damage or whether a
    device works.
3.  Uncertain predictions may be sent for manual review.
4.  The final valuation follows physical inspection.
5.  The purchase is completed only after the customer approves the final
    offer.
6.  The agreed value, collection status, and receiving partner must be
    recorded.
7.  Collected items should be routed to an appropriate recycling or
    refurbishment partner.
8.  Collector handovers and incentive status should be represented
    through digital records.

## 12. Open Decisions for the Development Team

The following details are not fully specified in the synopsis or Zeroth
Review and require team decisions:

-   Exact registration fields and account-verification process for each
    role.
-   Exact item-detail fields required for each supported category.
-   Supported image formats, file-size limits, and minimum image-quality
    rules.
-   Confidence threshold and manual-review procedure.
-   Pricing-data source, update frequency, and fallback behaviour.
-   Collector assignment method and pickup scheduling rules.
-   Physical inspection responsibility and inspection checklist.
-   Rejected final-offer handling, item return, and cancellation policy.
-   Payment method and payment confirmation process.
-   Collector incentive formula and settlement process.
-   Partner receiving confirmation and any partner-side application
    access.
-   Record retention, access permissions, and audit-history
    requirements.

## 13. Source Basis and Document Status

This application flow is based on:

-   **BCS586 Synopsis -- Smart E-Waste Recycling and Collection
    System:** customer image submission, AI-based category and
    visible-condition assessment, provisional purchase value, collection
    requests, pickup scheduling, final offer after physical inspection
    and approval, collector registration, collected-material records,
    transfer to authorized partners, and incentive mechanisms.
-   **Smart E-Waste Recycling and Collection System -- Zeroth Review:**
    four-layer architecture, valuation flow, purchase and collection
    workflow, manual review for uncertain predictions, handover records,
    receiving-partner details, and evaluation plan.

**Status:** Application flow draft for implementation planning. Proposed
navigation labels and workflow statuses are implementation aids and
should be confirmed by the team.
