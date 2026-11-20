# Smart E-Waste Recycling and Collection System

## Document 10 -- UI/UX Specification

**Project:** Smart E-Waste Recycling and Collection System\
**Document ID:** UIUX-10\
**Version:** 1.0\
**Status:** Proposed design specification\
**Frontend:** React.js\
**Backend integration:** FastAPI REST API\
**Primary users:** Customers, informal collectors, authorized
recycling/refurbishment partners, administrators

------------------------------------------------------------------------

## 1. Purpose

This document defines the proposed user interface and user experience
for the Smart E-Waste Recycling and Collection System. It describes the
application structure, user roles, navigation, page requirements,
principal workflows, reusable interface components, responsive
behaviour, accessibility considerations, and interface states.

The source documents establish the need for a simple, mobile-friendly
web application that supports customer item submission, multi-angle
image upload, AI identification, provisional valuation, collection
scheduling, collector workflows, and traceable transfer to authorized
recycling or refurbishment partners.

The screen layouts and visual design decisions in this document are
proposed implementation details. They are not supplied as finished UI
designs in the source PDFs.

## 2. UX objectives

The interface should:

1.  Make it straightforward for customers to submit discarded electronic
    items.
2.  Guide customers to capture and upload multiple useful views of an
    item.
3.  Explain AI identification and visible-condition results clearly.
4.  Present the estimated value as provisional, not as a guaranteed
    purchase price.
5.  Make customer interest, pickup scheduling, physical inspection, and
    final-offer approval understandable.
6.  Help collectors manage collection requests and record collection
    progress.
7.  Support clear handover records and transfer to authorized partners.
8.  Work on desktop, tablet, and mobile browser sizes.
9.  Communicate errors, uncertainty, and workflow status without
    misleading users.

## 3. User roles and interface areas

  -----------------------------------------------------------------------
  Role                                Main interface purpose
  ----------------------------------- -----------------------------------
  Customer                            Submit e-waste, upload images,
                                      review identification and
                                      provisional estimate, request
                                      pickup, review final offer, and
                                      track status

  Collector                           Register/manage collector details,
                                      view permitted collection requests,
                                      update collection progress, record
                                      collected items and handovers, and
                                      view incentive records

  Authorized partner                  View permitted incoming handovers
                                      and confirm receipt, if a
                                      partner-facing interface is
                                      implemented

  Administrator                       Manage users, categories, pricing
                                      rules, partner records,
                                      assignments, and operational
                                      records
  -----------------------------------------------------------------------

Partner access is a proposed implementation option. The source requires
connection to authorized recycling or refurbishment partners but does
not prescribe a dedicated partner portal.

## 4. Information architecture

### 4.1 Public pages

-   Landing page
-   About / How it works
-   Supported e-waste categories
-   Login
-   Registration
-   Contact or support information, if provided by the team

### 4.2 Customer pages

-   Customer dashboard
-   Submit an item
-   Image upload and review
-   Item assessment details
-   Provisional valuation
-   Collection request and scheduling
-   My submissions
-   Collection status and history
-   Physical inspection and final offer
-   Purchase / payment record
-   Handover and transfer history
-   Profile and saved addresses

### 4.3 Collector pages

-   Collector dashboard
-   Collector profile
-   Available or assigned collection requests
-   Collection request details
-   Pickup schedule
-   Update collection status
-   Record collected materials
-   Handover to partner
-   Handover history
-   Incentive records

### 4.4 Partner pages (if implemented)

-   Partner dashboard
-   Incoming handovers
-   Handover details
-   Confirm receipt
-   Receipt history

### 4.5 Administrator pages

-   Admin dashboard
-   User management
-   Collector management
-   Partner management
-   Item/category management
-   Pricing-rule management
-   Collection request management
-   Assignment management
-   Inspection and final-offer records
-   Payment and handover records
-   Operational reports

The exact navigation and administrative scope should be finalized
according to the features implemented in the prototype.

## 5. Global layout and navigation

### 5.1 Desktop layout

Proposed desktop structure:

``` text
+-------------------------------------------------------------+
| Logo / Project Name              Help       Profile / Logout |
+----------------------+--------------------------------------+
|                      |                                      |
| Role-based           | Page title                           |
| navigation           |                                      |
|                      | Main page content                    |
| Dashboard            |                                      |
| Submissions          | Cards / Forms / Tables / Status      |
| Collections           |                                      |
| Profile              |                                      |
|                      |                                      |
+----------------------+--------------------------------------+
```

Use a persistent sidebar for authenticated desktop views. The main
content area should prioritize the current task and avoid overcrowding.

### 5.2 Mobile layout

Proposed mobile structure:

``` text
+--------------------------------+
| Menu      Project Name Profile |
+--------------------------------+
|                                |
| Page title                     |
|                                |
| Main content                   |
|                                |
| Forms / Cards / Status         |
|                                |
+--------------------------------+
| Bottom navigation (if needed)  |
+--------------------------------+
```

On narrow screens, convert the sidebar into a menu drawer or compact
navigation. Tables should become stacked cards or use controlled
horizontal scrolling where necessary.

### 5.3 Navigation principles

-   Show only navigation items relevant to the signed-in user's role.
-   Keep the primary action visually prominent.
-   Use consistent labels for the same workflow throughout the
    application.
-   Preserve a clear route back to the dashboard and the previous
    workflow step.
-   Avoid exposing administrative or other users' data to ordinary
    users.

## 6. Landing page

### 6.1 Purpose

Explain the service and direct users to submit e-waste or register/sign
in.

### 6.2 Proposed content sections

1.  Header with project identity and login/register actions.
2.  Hero section explaining responsible e-waste collection.
3.  Primary call to action: **Submit E-Waste**.
4.  How it works:
    -   Upload item images and details.
    -   Review category and provisional estimate.
    -   Confirm interest and schedule collection.
    -   Complete physical inspection and final-offer approval.
    -   Record transfer to an authorized partner.
5.  Supported item categories.
6.  Explanation of informal collector participation.
7.  Traceability and handover explanation.
8.  Footer with contact and policy links, if available.

Do not advertise guaranteed prices or claim that an image can verify
whether a device works.

## 7. Registration and login

### 7.1 Registration page

Proposed fields:

-   Full name.
-   Email address.
-   Phone number.
-   Password.
-   Confirm password, if required by the chosen form design.
-   Account type, only where self-registration for that role is allowed.

Do not allow public users to select privileged administrator access.
Collector and partner onboarding should follow the role-approval process
selected by the team.

### 7.2 Login page

Proposed fields:

-   Email or configured login identifier.
-   Password.
-   Sign-in action.
-   Link to registration.
-   Clear invalid-credentials message.

### 7.3 UX requirements

-   Display field-level validation.
-   Preserve non-sensitive form values after validation errors where
    appropriate.
-   Do not display passwords in plain text by default.
-   Provide a password visibility toggle if implemented.
-   Display a clear loading state during authentication.
-   Redirect users to the dashboard appropriate to their role.

## 8. Customer dashboard

### 8.1 Purpose

Give customers a concise view of their submissions and the next action
required.

### 8.2 Proposed dashboard components

-   Welcome message.
-   Primary **Submit E-Waste** action.
-   Summary cards:
    -   Total submissions.
    -   Awaiting assessment.
    -   Estimates ready for review.
    -   Active collection requests.
    -   Completed transfers.
-   Recent item submissions.
-   Current collection status.
-   Pending customer decisions, especially final-offer approval.
-   Link to handover and transaction history.

Only show metrics supported by actual records. Do not display fabricated
savings, environmental impact, or purchase totals.

## 9. Item submission workflow

### 9.1 Step 1 -- Item details

Proposed fields:

-   Item title.
-   Category, if the user can select or confirm it.
-   Brand, where known.
-   Model/specifications, where known.
-   Description.
-   Weight or quantity, where relevant.
-   Pickup address or location.

Allow users to indicate that a model or specification is unknown rather
than forcing invented information.

### 9.2 Step 2 -- Multi-angle image upload

The upload page should:

-   Explain why multiple views are required.
-   Accept supported image files.
-   Display image previews.
-   Allow removal or replacement before submission.
-   Label views where the user can identify them, such as front, back,
    side, or damage close-up.
-   Show upload progress.
-   Explain image quality requirements.
-   Warn when a required view is missing, if the workflow defines
    required views.

Proposed layout:

``` text
+------------------------------------------------------+
| Upload item photographs                              |
| Capture the complete item from different angles.    |
|                                                      |
| [ Front view ] [ Back view ] [ Side view ]           |
|                                                      |
| [ Add image ]                                        |
|                                                      |
| Image previews with Replace / Remove actions        |
|                                                      |
| [ Back ]                              [ Continue ]   |
+------------------------------------------------------+
```

The required number of images and accepted file formats must match
backend validation rules.

### 9.3 Step 3 -- Review submission

Before final submission, show:

-   Entered item details.
-   Image thumbnails.
-   Selected or inferred category, if available.
-   Pickup details.
-   Edit actions.

Require the user to confirm that the submitted information is accurate.

## 10. Assessment and provisional valuation page

### 10.1 Purpose

Present the AI assessment and provisional estimate in a way that
communicates both useful information and uncertainty.

### 10.2 Proposed content

-   Item submission identifier.
-   Submitted image thumbnails.
-   Predicted category.
-   Visible-condition result, if implemented.
-   Assessment status.
-   Confidence/review indicator, if exposed by the product.
-   Provisional estimated value or range, when available.
-   Short explanation of valuation inputs.
-   Notice that the estimate is not a guaranteed purchase price.
-   Next action: express interest, request collection, or provide
    additional information.

### 10.3 Provisional estimate notice

Display a prominent but non-alarming notice:

> This is a provisional estimate based on the submitted images, item
> details, and configured valuation rules. The final offer is determined
> after physical inspection and requires your approval.

Do not use language such as "guaranteed price" or "confirmed device
value".

### 10.4 Uncertain assessment state

If image quality is insufficient or the model result is uncertain:

-   Explain that the system could not confidently assess the item.
-   Ask for clearer or additional photographs, or indicate that manual
    review is required.
-   Do not show an uncertain category as a confirmed result.
-   Do not generate a misleading valuation when required assessment
    inputs are unavailable.

## 11. Customer interest and collection scheduling

### 11.1 Interest decision

After reviewing the provisional estimate, the customer should be able
to:

-   Confirm interest and proceed.
-   Decline or cancel the submission, subject to workflow rules.

Use clear action labels. Do not imply that expressing interest completes
the purchase.

### 11.2 Collection request page

Proposed fields:

-   Item to be collected.
-   Pickup address.
-   Preferred date.
-   Preferred time slot, if supported.
-   Contact details or contact preference.
-   Optional collection note.

Show a summary before the request is submitted.

### 11.3 Collection status page

Display the current status and relevant details, for example:

-   Request submitted.
-   Collector assigned.
-   Pickup scheduled.
-   Item collected.
-   Inspection pending.
-   Final offer available.
-   Transfer completed.

These labels must match the backend's implemented status values. Do not
show a collector name, live location, or arrival time unless that
information is actually available.

## 12. Physical inspection and final-offer decision

### 12.1 Inspection information

The customer-facing page may display:

-   Inspection status.
-   Inspection date, when recorded.
-   Relevant inspection notes that are permitted for customer viewing.
-   Final offer amount and currency.
-   Explanation that the final offer follows physical inspection.

### 12.2 Customer decision

Provide distinct actions:

-   **Accept Final Offer**
-   **Reject Final Offer**

Before accepting, show a confirmation step containing the final amount
and item reference. Record the customer's decision and timestamp.

The interface must not mark a purchase as completed merely because the
customer opened or viewed the final-offer page. Purchase completion must
follow the backend workflow and recorded approval.

## 13. Purchase, payment, and handover history

### 13.1 Purchase details

Show the agreed value, purchase status, item reference, and relevant
dates where these records exist.

### 13.2 Payment status

Display only payment information returned by the backend. Use clear
status labels such as pending, processing, successful, or failed,
according to the implemented payment workflow.

Do not display a payment as successful based only on a browser-side
action or an unverified client response.

### 13.3 Handover history

Show:

-   Item reference.
-   Receiving partner, where recorded.
-   Transfer date.
-   Handover status.
-   Receipt confirmation, where available.

This page supports the project's traceability objective by making
recorded transfers understandable to permitted users.

## 14. Collector dashboard and workflows

### 14.1 Collector dashboard

Proposed components:

-   Collector profile status.
-   Assigned collection requests.
-   Upcoming pickups.
-   Requests requiring an update.
-   Recently collected items.
-   Pending handovers.
-   Incentive summary and history, if implemented.

### 14.2 Collection request list

Each request card should show only information necessary for the
collector's work:

-   Request/item reference.
-   Item category and short description.
-   Pickup area/address, subject to access policy.
-   Preferred schedule.
-   Current status.
-   Primary action.

Collectors should see only requests assigned to them or otherwise
explicitly permitted by the backend.

### 14.3 Collection details

Display:

-   Item summary and permitted images.
-   Customer contact and pickup information needed for the task.
-   Schedule and collection notes.
-   Status history.
-   Actions allowed at the current workflow stage.

### 14.4 Collection status update

Provide clear actions for valid transitions, such as accepting an
assignment, confirming a scheduled pickup, or recording collection.
Disable actions that are not valid for the current status.

The backend remains responsible for enforcing valid transitions and
collector permissions.

### 14.5 Handover recording

The collector interface should support recording:

-   Item being transferred.
-   Receiving partner.
-   Transfer date/time.
-   Material summary.
-   Notes or evidence fields, if implemented.

Show a confirmation before creating a handover record. A handover should
not be shown as received until the receiving partner or authorized
operator records receipt.

### 14.6 Incentives

Display recorded incentive entries and their statuses. Clearly
distinguish an accrued/recorded incentive from an amount that has
actually been paid.

## 15. Authorized partner interface

A partner-facing portal is optional and must be confirmed by the team.

If implemented, the interface should support:

-   Viewing incoming handovers assigned to that partner.
-   Viewing the permitted item and transfer details.
-   Confirming receipt.
-   Recording receipt date/time and permitted notes.
-   Viewing previous receipt records.

The partner must not be able to alter customer offers, unrelated item
submissions, or other partners' records.

If a separate partner login is not implemented, an administrator may
record partner receipt through an authorized administrative workflow.

## 16. Administrator interface

Proposed administrative functions:

-   View operational summary.
-   Search and review user records.
-   Approve or manage collector/partner accounts according to policy.
-   Configure item categories.
-   Manage pricing rules and their versions.
-   Review uncertain AI assessments.
-   Assign collection requests.
-   Record or review physical inspections.
-   Create final offers through the authorized process.
-   Review purchase, payment, and handover records.

Administrative pages must use role checks and audit important changes.
Do not expose administrative controls in customer or collector
navigation.

## 17. Reusable UI components

  -----------------------------------------------------------------------
  Component                           Purpose
  ----------------------------------- -----------------------------------
  Header                              Project identity, help, profile and
                                      logout

  Sidebar / mobile menu               Role-based navigation

  Summary card                        Dashboard counts and key status
                                      information

  Item card                           Item thumbnail, category,
                                      submission date and status

  Image uploader                      Multi-angle image selection,
                                      preview and removal

  Status badge                        Current workflow state

  Progress tracker                    Ordered steps in
                                      submission/collection workflow

  Offer panel                         Provisional estimate or final offer
                                      with clear distinction

  Confirmation dialog                 Confirm consequential actions

  Form field                          Consistent labels, validation and
                                      help text

  Data table                          Administrative and history records

  Empty state                         Guidance when no records exist

  Alert/message                       Error, warning, information and
                                      success feedback

  Loading indicator                   Communicate ongoing requests
  -----------------------------------------------------------------------

Reusable components should use consistent labels, spacing, and
interaction patterns.

## 18. Visual design direction

The following is a proposed visual direction, not a source-defined brand
identity.

### 18.1 Design principles

-   Clean, uncluttered layout.
-   Clear distinction between primary and secondary actions.
-   Readable typography and sufficient contrast.
-   Consistent spacing and form alignment.
-   Use of item photographs where they help users identify submissions.
-   Status labels that include text, not colour alone.
-   Calm presentation of provisional estimates and uncertainty.

### 18.2 Suggested visual language

A sustainability-oriented interface may use neutral backgrounds with
restrained green accents for primary actions and recycling-related
information. Use warning colours only for meaningful warnings, such as
uncertain assessments or failed actions.

The final colour palette, typography, logo, icons, and component library
should be selected by the team and applied consistently.

## 19. Responsive design requirements

  -----------------------------------------------------------------------
  Screen class                        Expected behaviour
  ----------------------------------- -----------------------------------
  Desktop                             Sidebar navigation, multi-column
                                      dashboard cards, full data tables
                                      where suitable

  Tablet                              Compact navigation, reduced column
                                      count, responsive forms and cards

  Mobile                              Single-column content,
                                      touch-friendly controls, image
                                      previews sized to viewport, compact
                                      navigation
  -----------------------------------------------------------------------

Additional requirements:

-   Prevent horizontal overflow in forms and cards.
-   Keep primary actions visible and easy to reach.
-   Use mobile-friendly date/time controls.
-   Ensure image upload works on supported mobile browsers.
-   Keep important status and offer information readable without
    zooming.
-   Do not rely on hover interactions for essential actions.

## 20. Accessibility and usability

-   Use semantic page headings and form labels.
-   Associate validation messages with their fields.
-   Ensure keyboard access to menus, dialogs, upload controls, and form
    actions.
-   Provide visible keyboard focus indicators.
-   Use sufficient text/background contrast.
-   Do not communicate status using colour alone.
-   Provide meaningful alternative text for informative images.
-   Use descriptive action labels rather than ambiguous labels such as
    "Click here".
-   Ensure buttons and interactive controls have adequate touch targets.
-   Announce important asynchronous status changes to assistive
    technologies where supported.
-   Keep error messages specific and actionable.

## 21. Interface states and feedback

Every data-driven page should account for the following states:

  -----------------------------------------------------------------------
  State                               Expected UI behaviour
  ----------------------------------- -----------------------------------
  Initial loading                     Show a loading indicator or
                                      skeleton and prevent duplicate
                                      submission

  Empty                               Explain that no records exist and
                                      provide the relevant next action

  Success                             Confirm the completed action and
                                      show the resulting status

  Validation error                    Identify the invalid field and
                                      explain how to correct it

  Network/API error                   Explain that the operation failed
                                      and provide a retry path where safe

  Unauthorized                        Ask the user to sign in again or
                                      explain that access is unavailable

  Forbidden                           Explain that the current account is
                                      not permitted to perform the action

  Not found                           Show a clear unavailable-record
                                      message

  Processing                          Explain that assessment or another
                                      operation is still in progress

  Review required                     Explain that additional images or
                                      manual review are needed

  Conflict                            Explain that the record has changed
                                      or the action is no longer valid
  -----------------------------------------------------------------------

Disable repeated submission while a request is being processed. For
operations that may have succeeded despite a network interruption,
refresh the record before allowing a duplicate action.

## 22. Frontend integration requirements

The React frontend should:

-   Use the versioned FastAPI endpoints defined in the Backend API
    Specification.
-   Keep API communication in a reusable service layer.
-   Store authentication credentials according to the security approach
    selected by the team.
-   Apply role-based navigation for usability while relying on backend
    authorization for actual access control.
-   Validate forms for user feedback and rely on backend validation as
    the authoritative check.
-   Handle image uploads using the API's multipart/form-data contract.
-   Display assessment and valuation states returned by the backend.
-   Refresh status after consequential workflow actions.
-   Avoid embedding model logic or valuation rules in the frontend.
-   Avoid hardcoding status transitions that differ from backend rules.

## 23. Proposed React component organization

``` text
frontend/
└── src/
    ├── app/
    │   ├── App.jsx
    │   └── routes.jsx
    ├── components/
    │   ├── layout/
    │   ├── forms/
    │   ├── items/
    │   ├── images/
    │   ├── offers/
    │   ├── status/
    │   └── common/
    ├── pages/
    │   ├── public/
    │   ├── customer/
    │   ├── collector/
    │   ├── partner/
    │   └── admin/
    ├── services/
    │   ├── api.js
    │   ├── authService.js
    │   ├── itemService.js
    │   ├── assessmentService.js
    │   ├── valuationService.js
    │   └── collectionService.js
    ├── hooks/
    ├── context/
    ├── utils/
    └── assets/
```

This is a proposed structure. The final directory organization may vary
while retaining separation between pages, reusable components, API
services, and shared application logic.

## 24. Usability testing checklist

Test the interface with representative customer and collector tasks.

### Customer tasks

-   Register and sign in.
-   Submit an item with details.
-   Upload multiple images.
-   Correct an invalid or low-quality image submission.
-   Review the category and visible-condition assessment.
-   Understand that the estimate is provisional.
-   Express interest and create a collection request.
-   View collection status.
-   Review and accept or reject a final offer.
-   View purchase and handover history.

### Collector tasks

-   Sign in and view permitted collection requests.
-   Open a request and understand pickup details.
-   Update collection progress.
-   Record collected material.
-   Create a handover record.
-   View handover and incentive history.

### General usability checks

-   Complete key tasks on mobile and desktop.
-   Identify confusing labels and unnecessary steps.
-   Check form validation and error recovery.
-   Check keyboard navigation and contrast.
-   Verify that role-specific data and actions are displayed correctly.
-   Measure workflow completion time as part of the project evaluation.

## 25. Open decisions

1.  Final logo, colour palette, typography, and visual identity.
2.  Exact public landing-page content.
3.  Whether customer registration supports only customers or also
    collector/partner self-registration.
4.  Whether a dedicated partner portal will be developed.
5.  Exact item categories and form fields.
6.  Required image count and view labels per category.
7.  Whether users can edit submissions after AI assessment.
8.  Whether customers can cancel a collection request and under which
    statuses.
9.  Final collection status labels and progress tracker design.
10. Whether map-based pickup selection or address entry is used in the
    prototype.
11. Which payment information is available for display.
12. Which dashboard metrics are supported by implemented database
    records.
13. Which accessibility and browser support targets will be tested.

------------------------------------------------------------------------

## 26. Source alignment and implementation status

The source documents describe a simple, mobile-friendly web platform
with customer and collector registration, multi-angle image upload, item
details, AI-based category and visible-condition assessment, provisional
valuation, offer review, physical inspection, customer approval, pickup
scheduling, collector coordination, digital handover records, and
transfer to authorized recycling or refurbishment partners.

The synopsis also identifies a smartphone-compatible interface and
location-based services. The zeroth review identifies the four system
layers: User & Item Submission, Identification & Valuation, Purchase &
Logistics, and Traceability & Recycling.

The detailed pages, navigation, forms, dashboard cards, colour
direction, component organization, and responsive behaviours in this
document are proposed UI/UX designs. They should be adjusted to the
features actually implemented and must not imply that unimplemented
payment, live tracking, partner portal, or automated assignment
capabilities are available.

------------------------------------------------------------------------

**End of Document 10 -- UI/UX Specification**
