# Smart E-Waste Recycling and Collection System

## Document 13 -- Project Roadmap

**Project:** Smart E-Waste Recycling and Collection System\
**Document ID:** ROADMAP-13\
**Version:** 1.0\
**Status:** Proposed implementation roadmap\
**Institution:** K. S. Institute of Technology, Bengaluru\
**Batch:** 2027_CSE_23

### Team

  Name            USN
  --------------- ------------
  Navaneeth M H   1KS24CS086
  Nanditha H G    1KS24CS085
  Jeevitha R      1KS24CS061
  Lochana G T     1KS24CS071

**Project Guide:** Mr. Prashanth H S

------------------------------------------------------------------------

## 1. Purpose

This document defines a phased roadmap for designing, implementing,
integrating, testing and demonstrating the Smart E-Waste Recycling and
Collection System.

The roadmap converts the project scope and the preceding project
documents into an ordered sequence of work. It identifies dependencies,
expected deliverables, completion criteria, risks and decision gates so
that the team can track progress without treating proposed tasks as
completed work.

## 2. Roadmap principles

1.  Implement the core customer item-submission and assessment workflow
    before expanding into optional features.
2.  Establish the database and API contracts before integrating the
    frontend and AI components.
3.  Treat image-based category and visible-condition outputs as
    assessments, not proof of internal functionality.
4.  Present valuations as provisional estimates until physical
    inspection and customer approval.
5.  Keep collection, purchase, payment and handover states traceable.
6.  Evaluate the AI model using a documented dataset and held-out test
    data.
7.  Complete functional and integration testing before the final
    demonstration.
8.  Record unresolved choices rather than silently assuming that a
    feature or external integration is available.

## 3. Project scope for roadmap planning

### 3.1 Core implementation

-   Customer registration and authentication.
-   Customer item submission with item details and multiple images.
-   Image validation and storage.
-   AI-assisted e-waste category identification.
-   Visible-condition assessment using the team's selected rubric:
    -   **Good:** Little or no visible external damage.
    -   **Mild:** Minor scratches, dents, cracks or visible wear.
    -   **Damaged:** Major visible damage, broken components or severe
        deformation.
-   Confidence-aware prediction and manual review for uncertain results.
-   Transparent rule-based provisional valuation.
-   Customer review and confirmation of interest.
-   Physical inspection and final-offer approval workflow.
-   Collection request and status tracking.
-   Collector and authorized partner workflow support.
-   Handover records and traceability.
-   Role-based access and basic operational administration.

### 3.2 Selected implementation stack

  Layer                             Selected technology
  --------------------------------- ----------------------------
  Frontend                          React.js
  Backend                           Python FastAPI
  Database                          PostgreSQL
  Image processing                  OpenCV
  Machine learning                  PyTorch
  Candidate classification models   ResNet18 or MobileNet
  Authentication                    JWT
  Maps                              OpenStreetMap with Leaflet

These are team-selected implementation choices. The project synopsis
identifies HTML/CSS/JavaScript, Flask or FastAPI, MySQL, OpenCV,
TensorFlow or PyTorch, and Google Maps API or OpenStreetMap as
technologies or options. PostgreSQL, React.js, JWT and Leaflet are not
mandated by the synopsis.

### 3.3 Features requiring scope confirmation

The team should confirm whether the following are required for the
academic prototype or should remain future enhancements:

-   Live payment gateway integration.
-   Automated partner onboarding and verification.
-   Production-grade geocoding and route optimization.
-   Automated market-price feeds.
-   Mobile application.
-   Advanced analytics and operational dashboards.
-   Cloud deployment and managed object storage.

Do not allow optional integrations to delay completion of the core
prototype unless they are explicitly required by the guide or evaluation
criteria.

## 4. Roadmap overview

The sequence below is a proposed work plan. The phase durations are
planning estimates and must be adjusted to the team's academic calendar,
review dates, available resources and actual progress.

  ------------------------------------------------------------------------------
  Phase             Workstream        Main outcome             Dependency
  ----------------- ----------------- ------------------------ -----------------
  0                 Scope and setup   Confirmed requirements,  None
                                      repository and           
                                      development environment  

  1                 Data and dataset  Documented image dataset Phase 0
                    preparation       and labelling protocol   

  2                 Database and      PostgreSQL schema and    Phase 0
                    backend           core FastAPI services    
                    foundation                                 

  3                 AI/ML pipeline    Evaluated                Phase 1
                                      image-classification     
                                      inference pipeline       

  4                 Frontend          Customer and operational Phase 2
                    implementation    React interfaces         

  5                 Workflow          End-to-end               Phases 2, 3 and 4
                    integration       submission-to-handover   
                                      workflow                 

  6                 Testing and       Verified functionality,  Phase 5
                    refinement        measured AI metrics and  
                                      resolved defects         

  7                 Deployment and    Reproducible setup and   Phase 6
                    demonstration     review-ready prototype   
  ------------------------------------------------------------------------------

## 5. Phase 0 -- Scope confirmation and project setup

**Objective:** Establish a shared understanding of the system and
prepare the development environment.

### Tasks

1.  Review the PRD, SRS, TRD, AppFlow, architecture, database design,
    API specification, AI/ML document, UI/UX specification, test plan
    and deployment guide.
2.  Confirm the minimum viable prototype features with the project
    guide.
3.  Confirm the four project roles: customer, collector, authorized
    partner and administrator, including which interfaces are included
    in the prototype.
4.  Confirm the selected technology stack and compatible versions.
5.  Create or organize the project repository and agreed folder
    structure.
6.  Establish Git branches, commit conventions and code-review
    practices.
7.  Configure local frontend, backend and PostgreSQL development
    environments.
8.  Create sanitized environment-variable examples.
9.  Create a shared issue tracker and task board.
10. Record unresolved decisions and assign owners.

### Deliverables

-   Confirmed project scope and prioritized backlog.
-   Repository and agreed folder structure.
-   Working local development environments.
-   Dependency and version record.
-   Environment-variable examples.
-   Initial task allocation and issue tracker.

### Completion criteria

-   Each team member can access the agreed project repository.
-   Backend, frontend and database can be started independently.
-   Requirements and optional features are clearly distinguished.
-   No production credentials are stored in the repository.

**Decision gate:** Do not begin parallel feature implementation until
the team agrees on the API contracts, data model ownership and core
workflow.

## 6. Phase 1 -- Dataset collection and preparation

**Objective:** Prepare a documented image dataset suitable for training
and evaluating the selected e-waste classification model.

### Tasks

1.  Finalize the categories to be supported in the first prototype,
    based on the project scope. The source examples include phones,
    computers, TVs, cables and appliances.
2.  Define image-capture instructions for multiple angles, whole-device
    views and useful close-ups.
3.  Define the image-label format and class mapping.
4.  Apply the team's visible-condition rubric consistently.
5.  Collect images from permitted sources and record their provenance
    and usage permissions.
6.  Remove corrupt, duplicate or unusable images.
7.  Review label quality and resolve inconsistent annotations.
8.  Split the dataset into training, validation and held-out test sets.
9.  Prevent images of the same physical item from leaking across splits
    where that would create an unrealistic evaluation.
10. Record dataset counts, class distribution, preprocessing decisions
    and known limitations.

### Deliverables

-   Dataset directory and manifest.
-   Category and condition-label mapping.
-   Image-capture and labelling guide.
-   Dataset provenance and permission record.
-   Training, validation and test split record.
-   Dataset quality summary.

### Completion criteria

-   Images can be loaded by the training pipeline.
-   Labels follow the documented class mapping.
-   Invalid images and duplicate records have been reviewed.
-   Held-out test data is separated from model training.
-   Dataset limitations and class imbalance are documented.

**Decision gate:** Do not report model performance until the dataset
split and evaluation procedure are fixed and reproducible.

## 7. Phase 2 -- Database and backend foundation

**Objective:** Implement the persistent data layer and the core backend
services.

### Tasks

1.  Create the PostgreSQL database and restricted application account.
2.  Implement the database schema based on Document 07.
3.  Add versioned migrations and verify constraints and relationships.
4.  Implement user registration, login and JWT validation.
5.  Implement role and record-level authorization.
6.  Implement item creation and item-detail retrieval.
7.  Implement multi-image upload, validation and metadata persistence.
8.  Implement collection-request and workflow-status services.
9.  Implement inspection, final-offer and handover record services.
10. Add request validation, consistent error responses and structured
    logging.
11. Implement the API endpoints described in Document 08.
12. Add backend unit and integration tests.

### Deliverables

-   PostgreSQL schema and migrations.
-   FastAPI application foundation.
-   Authentication and authorization services.
-   Item and image APIs.
-   Collection and inspection workflow APIs.
-   API documentation and backend test results.

### Completion criteria

-   Database migrations apply cleanly to a new development database.
-   Protected endpoints reject missing or invalid authentication.
-   Users cannot access records outside their permissions.
-   Item and image metadata persist correctly.
-   API responses follow the documented conventions.
-   Backend tests pass in the configured test environment.

**Decision gate:** Freeze the initial API contract and schema before
frontend integration. Later changes must be versioned and communicated.

## 8. Phase 3 -- AI/ML pipeline

**Objective:** Develop and evaluate an image-based classification
pipeline and connect it to the backend.

### Tasks

1.  Set up the PyTorch and OpenCV environment.
2.  Implement image loading, validation and preprocessing.
3.  Establish a baseline model.
4.  Train and compare the candidate architectures selected by the team,
    such as ResNet18 and MobileNet.
5.  Tune training settings using training and validation data only.
6.  Evaluate the selected model on held-out test data.
7.  Calculate accuracy, precision, recall and F1-score using the agreed
    evaluation method.
8.  Inspect class-wise performance and common misclassifications.
9.  Define a confidence-based review policy using validation evidence.
10. Save the model weights, class mapping and preprocessing metadata.
11. Implement the inference service.
12. Integrate inference with the FastAPI assessment workflow.
13. Test invalid images, uncertain predictions and model-loading
    failures.

### Deliverables

-   Reproducible training and evaluation code.
-   Dataset and model metadata.
-   Candidate-model comparison.
-   Selected model artifact.
-   Evaluation report with measured metrics.
-   Backend inference integration.

### Completion criteria

-   The selected model loads from the configured artifact path.
-   Preprocessing at inference matches the evaluated pipeline.
-   Evaluation results are measured and recorded, not estimated or
    fabricated.
-   Uncertain predictions can be flagged for manual review.
-   The system communicates that image assessment does not prove device
    functionality or internal condition.

**Decision gate:** Select a model based on measured performance, runtime
and project constraints---not architecture name alone.

## 9. Phase 4 -- Frontend implementation

**Objective:** Build the React interfaces required for the agreed user
workflows.

### Tasks

1.  Set up the React application and routing.
2.  Implement registration and login screens.
3.  Implement the customer dashboard.
4.  Implement item submission with item details and multi-angle image
    upload.
5.  Display assessment results and provisional valuation with
    appropriate disclaimers.
6.  Implement customer confirmation of interest.
7.  Implement collection scheduling and status tracking.
8.  Implement inspection result and final-offer approval screens.
9.  Implement collector dashboard and assigned collection views, if
    included in the agreed scope.
10. Implement partner-facing handover views, if included in the agreed
    scope.
11. Implement administrative views needed for review and operational
    control.
12. Integrate OpenStreetMap and Leaflet where location display is
    required.
13. Add loading, empty, success and error states.
14. Verify responsive behaviour on desktop and mobile-sized screens.
15. Integrate all screens with the agreed backend API.

### Deliverables

-   React application structure.
-   Authentication and dashboard interfaces.
-   Item submission and assessment screens.
-   Collection and purchase workflow screens.
-   Role-specific views included in the prototype.
-   Responsive UI and frontend integration tests.

### Completion criteria

-   Users can navigate the implemented workflows.
-   Form validation and API error handling are visible and
    understandable.
-   Multi-image submission works with the backend.
-   Assessment and valuation information is displayed as provisional.
-   Role-specific navigation does not expose unauthorized actions.

## 10. Phase 5 -- End-to-end workflow integration

**Objective:** Connect the frontend, backend, database, AI inference and
collection workflow into one demonstrable system.

### End-to-end sequence

1.  Customer registers or logs in.
2.  Customer submits item details and multiple images.
3.  Backend validates and stores the submission and image metadata.
4.  AI service identifies the likely category and visible condition.
5.  System generates a provisional estimate using documented valuation
    rules and available reference data.
6.  Customer reviews the assessment and confirms interest.
7.  Collection is scheduled or assigned according to the implemented
    workflow.
8.  Physical inspection is recorded.
9.  A final offer is presented to the customer.
10. Customer approval is recorded before the purchase is completed.
11. Payment status is recorded if payment handling is included in the
    prototype.
12. Item handover to the relevant collector or authorized partner is
    recorded.
13. Collection and handover status can be traced through the
    application.

### Integration tasks

-   Verify frontend and backend API compatibility.
-   Verify database transactions and status transitions.
-   Connect model inference to item assessment.
-   Connect provisional valuation to assessment output.
-   Verify manual review for uncertain predictions.
-   Verify customer approval before final purchase completion.
-   Verify collection, inspection and handover records.
-   Verify role-based access across all workflow stages.
-   Handle service failures without silently losing workflow state.

### Deliverables

-   Integrated application.
-   End-to-end workflow demonstration.
-   Integration test results.
-   Updated API and workflow documentation.
-   List of deferred or simulated integrations.

### Completion criteria

-   A test item can move through the implemented workflow.
-   The system retains the relevant item, assessment, valuation,
    inspection and handover records.
-   The final offer is distinguishable from the provisional estimate.
-   Unauthorized workflow transitions are rejected.
-   Failures produce controlled errors and do not falsely indicate
    success.

## 11. Phase 6 -- Testing, evaluation and refinement

**Objective:** Verify functional correctness, measure system performance
and address defects before the final review.

### Tasks

1.  Execute the test cases in Document 11.
2.  Run unit, API, database, frontend and integration tests.
3.  Test valid, invalid, oversized and unsupported image uploads.
4.  Test authentication, token expiry and role-based permissions.
5.  Test collection, inspection, final-offer approval and handover
    status transitions.
6.  Evaluate classification accuracy, precision, recall and F1-score on
    held-out data.
7.  Measure valuation error by comparing provisional estimates with
    final inspected offers when sufficient real or controlled evaluation
    records exist.
8.  Measure workflow completion time under a documented test procedure.
9.  Test responsive UI and map behaviour.
10. Review security, input validation, logging and sensitive-data
    handling.
11. Fix high-severity defects and rerun affected tests.
12. Record limitations and any functionality that remains simulated.

### Deliverables

-   Completed test execution record.
-   AI/ML evaluation report.
-   Valuation evaluation record, where data is available.
-   Defect log and resolution status.
-   Updated system documentation.
-   Demonstration test dataset and test accounts.

### Completion criteria

-   Critical test cases pass.
-   No unresolved critical defect blocks the core workflow.
-   AI metrics are reported with the dataset and evaluation method.
-   Valuation results are not represented as guaranteed prices.
-   Known limitations and deferred features are disclosed.

**Decision gate:** Do not present unexecuted tests as passed or
unmeasured AI/valuation performance as achieved results.

## 12. Phase 7 -- Deployment preparation and project demonstration

**Objective:** Prepare a reproducible environment and demonstrate the
verified prototype.

### Tasks

1.  Follow Document 12 to configure the target environment.
2.  Record software and dependency versions.
3.  Configure environment-specific secrets and database access.
4.  Apply database migrations.
5.  Place the evaluated model artifact in the configured location.
6.  Configure image storage and map settings.
7.  Build the React frontend.
8.  Start the FastAPI backend using an appropriate deployment
    configuration.
9.  Execute the deployment smoke tests.
10. Verify database and image backup procedures.
11. Prepare demonstration accounts and sample items.
12. Prepare a short workflow demonstration covering item submission,
    assessment, provisional valuation, inspection and traceability.
13. Prepare the final project report and presentation.
14. Record the deployed or demonstration build version and known
    limitations.

### Deliverables

-   Reproducible deployment or demonstration setup.
-   Deployment configuration record.
-   Smoke-test results.
-   Demonstration data and test accounts.
-   Final project report and presentation.
-   Final limitations and future-work list.

### Completion criteria

-   The application starts from the documented setup procedure.
-   Core smoke tests pass in the target environment.
-   Demonstration data is prepared without exposing real user
    information.
-   The team can explain the AI, valuation and physical-inspection
    boundaries.
-   The final presentation accurately reflects implemented and tested
    functionality.

## 13. Suggested milestone plan

The following is an illustrative schedule. Replace the relative weeks
with actual dates after confirming the academic calendar and review
deadlines.

  -----------------------------------------------------------------------
  Milestone               Suggested period        Evidence required
  ----------------------- ----------------------- -----------------------
  M0 -- Scope and setup   Week 1                  Confirmed backlog,
  approved                                        repository and setup
                                                  record

  M1 -- Dataset protocol  Weeks 2--3              Label guide, dataset
  and initial dataset                             manifest and split
  ready                                           record

  M2 -- Database and core Weeks 2--4              Migrations, API tests
  backend ready                                   and authentication

  M3 -- Initial AI model  Weeks 4--6              Model comparison and
  evaluated                                       held-out evaluation

  M4 -- Core frontend     Weeks 4--6              UI walkthrough and API
  screens ready                                   integration evidence

  M5 -- End-to-end        Weeks 7--8              Demonstration of
  workflow integrated                             complete implemented
                                                  workflow

  M6 -- Testing and       Weeks 9--10             Test results, metrics
  refinement complete                             and defect log

  M7 -- Deployment and    Weeks 11--12            Smoke-test record,
  final review ready                              final report and
                                                  presentation
  -----------------------------------------------------------------------

Phases may overlap where dependencies allow. For example, frontend
layout work can begin while backend services are being developed, but
final integration depends on stable API contracts.

## 14. Workstream ownership

The team has four members. The following is a proposed allocation by
workstream, not an assignment of named individuals. The team should
agree on named owners and backups.

  -----------------------------------------------------------------------
  Workstream              Primary                 Supporting
                          responsibilities        responsibilities
  ----------------------- ----------------------- -----------------------
  Frontend and UI/UX      React setup, screens,   API integration and
                          navigation, responsive  usability testing
                          layout                  

  Backend and database    FastAPI, PostgreSQL,    Workflow integration
                          authentication, APIs    and security testing
                          and migrations          

  AI/ML and dataset       Dataset preparation,    Inference integration
                          OpenCV pipeline,        and model documentation
                          PyTorch training and    
                          evaluation              

  Integration and quality End-to-end integration, Support frontend,
                          test execution,         backend and ML testing
                          deployment and          
                          documentation           
                          coordination            
  -----------------------------------------------------------------------

Each workstream should have one accountable owner. Shared code changes
should be reviewed by at least one other team member. All members should
understand the overall application flow for the project review.

## 15. Dependency map

``` text
Scope confirmation and repository setup
              |
       +------+------+
       |             |
Dataset preparation  Database and backend foundation
       |             |
AI/ML pipeline       Frontend implementation
       |             |
       +------+------+
              |
      End-to-end integration
              |
      Testing and evaluation
              |
    Deployment and demonstration
```

Key dependencies:

-   Model training depends on dataset preparation and a stable label
    mapping.
-   AI inference integration depends on a saved model artifact and
    defined input/output contract.
-   Frontend integration depends on stable API request and response
    formats.
-   Collection and handover workflows depend on database entities and
    authorized status transitions.
-   Deployment depends on tested application configuration, migrations
    and model assets.

## 16. Risk register and mitigation

  -----------------------------------------------------------------------
  Risk                    Potential impact        Mitigation
  ----------------------- ----------------------- -----------------------
  Insufficient or         Weak or biased          Document class
  imbalanced image        classification          distribution, collect
  dataset                 performance             permitted examples and
                                                  report limitations

  Inconsistent condition  Unreliable condition    Use a written rubric
  labels                  predictions             and review uncertain
                                                  labels

  Model overfitting or    Misleading evaluation   Keep held-out data
  data leakage            results                 separate and use a
                                                  reproducible split

  Model inference too     Poor response time      Benchmark CPU inference
  slow on available                               and evaluate a lighter
  hardware                                        candidate model

  Unclear or outdated     Unreliable provisional  Document valuation
  pricing references      estimates               rules and data sources;
                                                  require physical
                                                  inspection

  API or schema changes   Integration delays      Agree on contracts
  during parallel work                            early and version
                                                  changes

  Unauthorized access to  Privacy and security    Enforce authentication,
  user records            risk                    role checks and record
                                                  ownership

  Image storage growth    Disk exhaustion or data Set upload limits,
                          loss                    retention policy and
                                                  backup procedures

  External map service    Map may not load        Check tile-service
  limitations             consistently            policy and provide a
                                                  graceful fallback

  Optional integrations   Core prototype delayed  Prioritize minimum
  expand scope                                    viable workflow and
                                                  defer nonessential
                                                  features

  Loss of project data or Rework and missed       Maintain version
  model artifacts         milestones              control and tested
                                                  backups

  Team workload imbalance Delays in critical      Assign owners, review
                          workstreams             progress and share
                                                  technical knowledge
  -----------------------------------------------------------------------

## 17. Progress tracking

Track each task using a consistent status:

-   **Not Started:** Work has not begun.
-   **In Progress:** Work is actively being implemented.
-   **Blocked:** Work cannot proceed because of a dependency or
    unresolved issue.
-   **In Review:** Implementation is complete and awaiting review or
    testing.
-   **Completed:** Acceptance criteria have been met and evidence is
    recorded.
-   **Deferred:** The team has explicitly moved the task outside the
    current prototype scope.

Recommended task record:

  Field                Description
  -------------------- ---------------------------------------------
  Task ID              Unique identifier
  Phase                Roadmap phase
  Task                 Specific work item
  Owner                Accountable team member
  Priority             Critical, High, Medium or Low
  Status               One of the defined statuses
  Dependency           Prerequisite task or decision
  Planned completion   Agreed target date
  Actual completion    Date completed
  Evidence             Commit, test result, screenshot or document
  Blocker              Issue preventing progress

A task should be marked Completed only when its acceptance criteria are
met. A code commit alone does not prove that a feature is integrated or
tested.

## 18. Definition of project completion

The prototype can be considered ready for final academic demonstration
when:

1.  The agreed core requirements are implemented.
2.  Customers can submit item details and multiple images.
3.  The system can produce an AI-assisted category and visible-condition
    assessment for supported inputs.
4.  The system can generate a transparent provisional estimate from
    configured rules and available references.
5.  Uncertain predictions can be identified for manual review.
6.  The workflow distinguishes provisional estimates from inspected
    final offers.
7.  Customer approval is recorded before purchase completion.
8.  Collection and handover records support traceability.
9.  Authentication and authorization protect relevant application
    functions.
10. The implemented frontend and backend operate together.
11. Test execution and AI evaluation evidence are documented.
12. Deployment or demonstration setup is reproducible.
13. Limitations, unimplemented integrations and future enhancements are
    clearly stated.

## 19. Future enhancements

The following may be considered after the core prototype is stable and
the project scope permits:

-   Expanded e-waste categories and larger, more diverse datasets.
-   Improved multi-view image fusion.
-   More detailed condition assessment.
-   Better-calibrated valuation using verified market and partner data.
-   Production partner onboarding and verification.
-   More advanced collection assignment and route planning.
-   Secure payment gateway integration.
-   Private cloud object storage and scalable inference.
-   Analytics for collection volumes, material categories and workflow
    performance.
-   Mobile application support.

These are possible future directions, not commitments that they will be
implemented in the current project.

## 20. Review and change control

Review roadmap progress at regular team meetings and at each academic
review milestone.

When changing the roadmap:

1.  Identify the requirement, risk or dependency prompting the change.
2.  Assess the effect on scope, schedule, architecture, database and API
    contracts.
3.  Confirm whether the change is required for the prototype.
4.  Assign an owner and revised target date.
5.  Update affected project documents.
6.  Record the decision and its date.
7.  Communicate the change to all team members.

The project guide's directions and the institution's review requirements
take precedence over this proposed schedule.

## 21. References to project documents

-   Document 01 -- Product Requirements Document (PRD).
-   Document 02 -- Software Requirements Specification (SRS).
-   Document 03 -- Technical Requirements Document (TRD).
-   Document 04 -- Business Model Canvas (BMC).
-   Document 05 -- Application Flow (AppFlow).
-   Document 06 -- System Architecture Document.
-   Document 07 -- Database Design / Backend Schema.
-   Document 08 -- Backend API Specification.
-   Document 09 -- AI/ML Technical Document.
-   Document 10 -- UI/UX Specification.
-   Document 11 -- Test Plan & Test Cases.
-   Document 12 -- Deployment & Configuration Guide.
-   Project source: Smart E-Waste Recycling and Collection System Zeroth
    Review and BCS586 Synopsis.

## 22. Document status

This roadmap is a proposed plan for completing the Smart E-Waste
Recycling and Collection System prototype. The schedule, named task
owners, hosting decisions and optional feature scope must be confirmed
by the team and project guide. No phase or milestone should be treated
as completed until the team has produced and reviewed the corresponding
evidence.
