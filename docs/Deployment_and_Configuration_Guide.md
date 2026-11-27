# Smart E-Waste Recycling and Collection System

## Document 12 -- Deployment & Configuration Guide

**Project:** Smart E-Waste Recycling and Collection System\
**Document ID:** DEP-12\
**Version:** 1.0\
**Status:** Proposed deployment and configuration guide\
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

This document describes the proposed setup, configuration, deployment,
verification, maintenance and rollback procedures for the Smart E-Waste
Recycling and Collection System.

It is intended to help the project team configure a repeatable
development environment and prepare the application for a controlled
demonstration or later production deployment. It does not indicate that
the system has already been deployed.

## 2. Scope

The guide covers the selected implementation stack:

-   Frontend: React.js
-   Backend: Python FastAPI
-   Database: PostgreSQL
-   Image processing and machine learning: OpenCV and PyTorch
-   Authentication: JSON Web Tokens (JWT)
-   Maps: OpenStreetMap with Leaflet
-   Database access: a Python PostgreSQL driver and a migration
    mechanism selected by the team

It covers local development on Windows and Linux, configuration
management, database initialization, model and image storage,
application startup, deployment considerations, operational checks and
troubleshooting.

Docker, cloud hosting, managed databases and object-storage services are
optional deployment choices. No particular provider or hosting account
is assumed.

## 3. Source requirements and selected implementation choices

The project synopsis identifies Python 3.x, HTML/CSS/JavaScript, Flask
or FastAPI, MySQL, OpenCV, TensorFlow or PyTorch, and Google Maps API or
OpenStreetMap as possible technologies. It also identifies a computer
with an Intel Core i5 or equivalent processor, 8 GB RAM, 256 GB SSD and
internet connectivity as the baseline hardware requirement.

The team has selected React.js, FastAPI, PostgreSQL, PyTorch, OpenCV,
JWT and OpenStreetMap with Leaflet for its implementation.

  Area               Source document position                 Team's selected implementation
  ------------------ ---------------------------------------- --------------------------------
  Frontend           HTML, CSS and JavaScript                 React.js
  Backend            Flask or FastAPI                         FastAPI
  Database           MySQL                                    PostgreSQL
  AI framework       TensorFlow or PyTorch                    PyTorch
  Image processing   OpenCV                                   OpenCV
  Authentication     Not prescribed as a specific mechanism   JWT
  Maps               Google Maps API or OpenStreetMap         OpenStreetMap with Leaflet

PostgreSQL is therefore a team implementation decision, not a database
mandated by the synopsis. The exact hosting provider, production
topology, migration tool, image-storage provider and payment provider
remain decisions for the team.

## 4. Deployment environments

Maintain separate configurations for the following environments.

  -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Environment             Purpose                 Configuration guidance                                                  Status / Verification
  ----------------------- ----------------------- ----------------------------------------------------------------------- -----------------------------------------------------------------------------------
  Development             Individual development  Local React, FastAPI                                                    Operational on Windows host
                          and integration         and PostgreSQL/SQLite services

  Testing                 Functional, integration Isolated test database,                                                 Automated suites passing
                          and acceptance testing  PyTorch inference and mock/test assets                                  (28/28 pytest, 11/11 frontend, 6/6 ML)

  Demonstration           Project review or       Stable application build (`frontend/dist`),                             Verified end-to-end (12-stage
                          controlled              multi-tenant database, pre-seeded accounts,                             lifecycle workflow validated)
                          demonstration           and real PyTorch model weights

  Production (External)   Real users and          Hardened cloud hosting, managed PostgreSQL, HTTPS,                     **Pending external cloud provisioning**
                          operational             domain, object storage, and secrets manager.                            (See Section 4.1 for prerequisites)
                          transactions            
  -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

Do not reuse production credentials or personal data in development or
testing. Each environment should have its own environment variables and
database.

### 4.1 Production Deployment Readiness & External Hosting Prerequisites

To transition from the currently verified local demonstration and production-grade build to an externally accessible production environment (e.g., AWS, Render, Railway, Azure, or DigitalOcean), the following external infrastructure prerequisites must be provisioned with user authorization:

1. **External Compute & Container Hosting:**
   - FastAPI ASGI container service (e.g., AWS ECS/Fargate, Render Web Service, or Docker VM) running with minimum 2 vCPU and 4GB RAM to support PyTorch CPU inference.
   - Frontend static SPA hosting (e.g., Cloudflare Pages, AWS S3 + CloudFront, or Vercel) serving `frontend/dist/`.
2. **Managed Production Database:**
   - Managed PostgreSQL 15+ instance with connection pooling (`pgbouncer`), automated daily snapshots, and SSL enforcement.
3. **Domain, DNS & SSL/TLS:**
   - Registered custom domain name (e.g., `api.smart-ewaste.org` and `app.smart-ewaste.org`).
   - Automated TLS certificates (Let's Encrypt / AWS ACM) enforcing HTTPS with HSTS headers.
4. **Secrets & Object Storage:**
   - Production secrets stored securely in Cloud Secrets Manager (AWS Secrets Manager, Doppler, or HashiCorp Vault) for `SECRET_KEY`, database credentials, and CORS origins.
   - Cloud object storage (AWS S3 or Cloudflare R2) configured for immutable item image uploads replacing local `./uploads`.
5. **No External Paid Resources Policy:**
   - Per project governance, no paid external cloud accounts, hosting services, or domain registrations are created without explicit user approval. Until external credentials/hosting are provided, production deployment is maintained in local production-ready state.

## 5. Hardware and software prerequisites

### 5.1 Hardware

The source synopsis gives the following baseline:

-   Intel Core i5 processor or equivalent.
-   At least 8 GB RAM.
-   At least 256 GB SSD.
-   Internet connectivity.
-   Smartphone or digital camera for capturing item images.

Model training may require more memory and processing capacity depending
on dataset size and model configuration. The prototype should be
designed to support CPU inference where practical.

### 5.2 Software

Install the following on the development machine:

-   Windows or Linux.
-   A supported Python 3.x release compatible with the selected PyTorch
    and OpenCV packages.
-   Node.js and npm.
-   PostgreSQL.
-   Git.
-   A code editor or IDE.
-   A modern web browser.

Record the exact versions used by the team in the project repository's
setup notes. Do not assume that the latest versions of all dependencies
are mutually compatible.

## 6. Suggested repository layout

The following is a proposed layout. Adapt it to the actual repository
without moving or renaming existing project files unnecessarily.

``` text
smart-ewaste-system/
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── migrations/
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── ml/
│   ├── datasets/
│   ├── models/
│   ├── training/
│   └── evaluation/
├── storage/
│   └── item-images/
├── docs/
└── README.md
```

Keep large datasets, trained model weights, uploaded user images,
database dumps and secrets out of source control unless the team has
deliberately chosen a secure and appropriate storage process.

## 7. Local environment setup

### 7.1 Windows setup

Open PowerShell in the project directory.

Check the installed tools:

``` powershell
python --version
node --version
npm --version
git --version
```

Create and activate a Python virtual environment:

``` powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, use the activation method approved for
the machine or run the environment's Python executable directly. Do not
weaken the machine-wide execution policy merely to activate a project
environment.

Install backend dependencies:

``` powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 7.2 Linux setup

``` bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If the operating system does not provide the required Python
virtual-environment package, install the distribution's corresponding
package before creating the environment.

### 7.3 Dependency management

Maintain a `requirements.txt` or equivalent locked dependency
specification for the backend. Include the packages actually used by the
implementation, such as:

-   FastAPI.
-   Uvicorn or the chosen ASGI server.
-   SQLAlchemy or the selected database-access library, if used.
-   A PostgreSQL driver.
-   The selected migration tool, if used.
-   PyTorch.
-   OpenCV.
-   A JWT implementation.
-   Password-hashing utilities.
-   Image-validation utilities.
-   Test dependencies.

Do not copy this list blindly into the dependency file. Confirm package
names, compatible versions and platform support before pinning them.
Keep frontend dependencies in `package.json` and commit the package lock
file.

## 8. PostgreSQL configuration

### 8.1 Database creation

Install and start PostgreSQL using the official installer or the
operating system's package manager. Create a dedicated database and
application user. Use a separate database and user for automated tests.

Example SQL (replace the sample database, username and password before
execution):

``` sql
CREATE USER ewaste_app WITH PASSWORD 'REPLACE_WITH_A_STRONG_PASSWORD';
CREATE DATABASE ewaste_db OWNER ewaste_app;
```

The application should connect using the dedicated application account
rather than a PostgreSQL superuser.

### 8.2 Connection configuration

Store the connection string in the backend environment file. A typical
SQLAlchemy-style PostgreSQL URL is:

``` text
DATABASE_URL=postgresql+psycopg://ewaste_app:REPLACE_WITH_PASSWORD@localhost:5432/ewaste_db
```

The actual URL scheme must match the PostgreSQL driver selected by the
project. URL-encode special characters in credentials where required.

### 8.3 Schema initialization and migrations

Use the database schema and relationships documented in Document 07.
Apply schema changes through versioned migrations rather than manually
changing a shared database without recording the change.

Recommended sequence:

1.  Create the database and application user.
2.  Configure the database URL.
3.  Run the project's migration command.
4.  Verify that all expected tables and constraints exist.
5.  Insert only controlled development or test reference data.
6.  Run database connectivity and repository tests.

The exact migration framework and command must be recorded after the
team selects and configures it. Do not assume that migrations are
already present.

## 9. Environment variables and secrets

Create local environment files from the examples below. Keep real `.env`
files out of Git. Commit only sanitized `.env.example` files.

### 9.1 Backend `.env.example`

``` dotenv
APP_NAME=Smart E-Waste Recycling and Collection System
APP_ENV=development
DEBUG=true
API_HOST=127.0.0.1
API_PORT=8000

DATABASE_URL=postgresql+psycopg://ewaste_app:CHANGE_ME@localhost:5432/ewaste_db

JWT_SECRET_KEY=REPLACE_WITH_A_LONG_RANDOM_SECRET
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

FRONTEND_ORIGIN=http://localhost:5173

IMAGE_STORAGE_PATH=../storage/item-images
MAX_IMAGE_SIZE_MB=10
ALLOWED_IMAGE_TYPES=image/jpeg,image/png,image/webp

MODEL_PATH=../ml/models/current_model.pth
MODEL_DEVICE=cpu
MODEL_CONFIDENCE_THRESHOLD=REVIEW_THRESHOLD_TO_BE_CONFIGURED

MAP_TILE_ATTRIBUTION=© OpenStreetMap contributors

LOG_LEVEL=INFO
```

These values are examples, not production credentials or final project
settings. The confidence threshold must be selected through model
validation; it must not be treated as a measured value merely because a
placeholder is present.

### 9.2 Frontend `.env.example`

For a Vite-based React application:

``` dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Only values intended to be public in the browser should use frontend
environment variables. Never place database passwords, JWT signing
secrets or private API credentials in frontend variables.

### 9.3 Secret-handling rules

-   Generate a strong, unpredictable JWT signing secret for each
    environment.
-   Never commit real secrets to Git.
-   Do not return secrets in API responses or application logs.
-   Restrict access to environment files and deployment secret stores.
-   Rotate exposed credentials immediately.
-   Use HTTPS in any deployment accessible beyond the local machine.
-   Configure token expiry and authorization checks on protected
    endpoints.

## 10. Image and model asset configuration

### 10.1 Uploaded item images

The application accepts multiple views of an e-waste item to support
category identification and visible-condition assessment.

Configure image storage with the following controls:

-   Validate file type and file size on the server.
-   Generate server-side filenames; do not trust user-supplied paths.
-   Store files outside the public frontend directory.
-   Associate each image with its item record and metadata.
-   Restrict image access according to user and role permissions.
-   Use a documented retention and deletion policy.
-   Back up image data where it is required for project operation.

For local development, a directory such as `storage/item-images/` may be
used. For a future hosted deployment, the team may choose private object
storage. That choice is not fixed by the source documents.

### 10.2 Dataset

Keep training, validation and test datasets organized and
access-controlled. Use a documented class-label mapping and consistent
visible-condition rubric.

Do not mix test images into training data. Keep dataset provenance,
collection permissions, label definitions and split details in the ML
documentation. The source synopsis does not prescribe a fixed dataset;
the team must select and document one.

### 10.3 Model weights

Store trained weights in a controlled model directory, for example:

``` text
ml/
└── models/
    ├── current_model.pth
    └── model_metadata.json
```

The metadata should identify the model architecture, model version,
class mapping, preprocessing configuration, training dataset version and
evaluation results. The file name in the environment configuration must
match the actual saved model.

Do not commit large model weights to the repository unless the team has
agreed on an appropriate versioning strategy. Do not claim a model is
ready for use until it has been evaluated on held-out data.

### 10.4 Inference configuration

The inference service should:

1.  Load the configured model at startup or through a controlled
    model-loading process.
2.  Apply the same preprocessing used during model evaluation.
3.  Validate the input image and handle unreadable files.
4.  Return predicted category, visible-condition output where
    implemented, confidence information and model version.
5.  Flag low-confidence or uncertain predictions for manual review.
6.  Avoid presenting image-based assessment as proof that a device is
    functional or internally undamaged.

## 11. Backend configuration and startup

### 11.1 Configure the backend

1.  Navigate to the backend directory.
2.  Activate the Python virtual environment.
3.  Install the pinned dependencies.
4.  Create the local `.env` file from `.env.example`.
5.  Configure PostgreSQL and apply migrations.
6.  Confirm the configured model path exists if inference is enabled.
7.  Start the FastAPI application.

Example development command:

``` bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Run the command from the directory in which the `app` package is
importable. Adjust the module path if the actual repository structure
differs.

The interactive API documentation is normally available at:

``` text
http://127.0.0.1:8000/docs
```

Disable debug mode and interactive documentation as appropriate for a
hardened production deployment.

### 11.2 CORS

Configure Cross-Origin Resource Sharing to allow only the frontend
origins required by the environment.

For local development, the allowed origin may be `http://localhost:5173`
when using Vite's default development port. If the frontend uses another
port, configure that exact origin.

Do not use unrestricted origins in production. Configure allowed methods
and headers deliberately, and ensure the authentication approach is
compatible with the CORS and cookie settings.

## 12. Frontend configuration and startup

Navigate to the frontend directory and install dependencies:

``` bash
npm install
```

Create the frontend environment file using `.env.example`, then start
the development server:

``` bash
npm run dev
```

The frontend should use the configured API base URL rather than
hardcoding backend URLs throughout the code.

Before a demonstration or deployment, create and test a production
build:

``` bash
npm run build
```

Use the project's configured preview or static hosting mechanism to
verify the generated build. The exact command may differ depending on
the React build tool selected.

## 13. OpenStreetMap and Leaflet configuration

The map interface uses OpenStreetMap data rendered through Leaflet.

Deployment configuration should:

-   Include the required OpenStreetMap attribution.
-   Configure the tile layer according to the selected tile service's
    usage policy.
-   Avoid assuming that the public tile service provides an unrestricted
    production hosting guarantee.
-   Request location permission only when required by a user-facing
    feature.
-   Handle denied location permission and unavailable coordinates.
-   Validate collection addresses and coordinates before using them in
    collection workflows.
-   Avoid exposing private customer addresses to unauthorized users.

The source synopsis permits OpenStreetMap as a map option. Leaflet is
the team's selected frontend mapping library. The final tile provider,
usage limits and any geocoding service remain to be selected and
documented.

## 14. Authentication and access control

Configure JWT-based authentication in the backend.

-   Hash passwords using a suitable password-hashing algorithm; never
    store plaintext passwords.
-   Verify tokens on protected API endpoints.
-   Enforce role-based permissions for customers, collectors, partners
    and administrators where those roles are implemented.
-   Ensure users can access only records they are authorized to view.
-   Apply token expiry and a defined token renewal or re-authentication
    policy.
-   Avoid logging passwords, access tokens or signing secrets.
-   Use secure transport for credentials and tokens outside local
    development.

The exact JWT claims, refresh-token strategy and account-recovery flow
must match the implemented authentication design in the API
specification.

## 15. Logging, monitoring and backups

### 15.1 Application logging

Record operational events needed for debugging and audit, including:

-   Application startup and shutdown.
-   Authentication failures, without logging credentials.
-   API errors and request identifiers.
-   Image validation failures.
-   AI assessment failures and model version.
-   Valuation and inspection workflow transitions.
-   Collection and handover status changes.
-   Database connectivity errors.

Avoid logging sensitive personal information or full uploaded image
contents. Use consistent timestamps and severity levels.

### 15.2 Database backups

For a local PostgreSQL database, a logical backup can be created using
`pg_dump`:

``` bash
pg_dump -U ewaste_app -h localhost -d ewaste_db -F c -f ewaste_backup.dump
```

Restore into a prepared target database using the corresponding
PostgreSQL restore utility:

``` bash
pg_restore -U ewaste_app -h localhost -d ewaste_restore_db ewaste_backup.dump
```

These are example commands. Confirm the installed PostgreSQL client
version, authentication configuration and restore procedure before
relying on them.

Back up uploaded images and model metadata separately from the database.
A database backup alone does not preserve image files or model weights.
Test restoration periodically and restrict access to backup files.

## 16. Optional deployment approach

The team may deploy the application using separate frontend, backend and
PostgreSQL services, or another architecture that meets the project
requirements.

A possible deployment arrangement is:

-   React production build served by a static web server or hosting
    service.
-   FastAPI application served by a production-capable ASGI server
    behind a reverse proxy.
-   PostgreSQL hosted on a secured database service or managed server.
-   Private image storage with controlled access.
-   Model weights deployed with the backend or loaded from a secured
    artifact store.

This is a proposed topology, not a selected hosting provider or an
assertion that deployment has occurred.

### Production considerations

-   Use HTTPS.
-   Restrict database network access.
-   Store secrets in a protected environment or secret manager.
-   Disable development reload and debug settings.
-   Configure allowed frontend origins explicitly.
-   Apply database migrations through a controlled release procedure.
-   Set request and upload-size limits.
-   Configure health checks and application logs.
-   Back up database and image storage.
-   Monitor disk space, memory, CPU and inference latency.
-   Document the deployed application version and model version.

Docker and cloud hosting can be considered if useful, but neither is
required by the source synopsis or assumed by this guide.

## 17. Smoke-test procedure

After configuration, execute the following checks in a non-production
environment.

  -----------------------------------------------------------------------
  ID                      Check                   Expected result
  ----------------------- ----------------------- -----------------------
  DEP-ST-01               Start PostgreSQL        Database service starts
                                                  successfully

  DEP-ST-02               Connect using           Application can connect
                          application credentials to the intended
                                                  database

  DEP-ST-03               Apply database          Expected tables and
                          migrations              constraints are present

  DEP-ST-04               Start FastAPI           Backend starts without
                                                  import or configuration
                                                  errors

  DEP-ST-05               Open API health         Healthy response is
                          endpoint, if            returned
                          implemented             

  DEP-ST-06               Open API documentation  API documentation loads
                          in development          

  DEP-ST-07               Start React frontend    Frontend loads in the
                                                  browser

  DEP-ST-08               Verify                  Request succeeds
                          frontend-to-backend     without an unintended
                          request                 CORS failure

  DEP-ST-09               Register or             Authentication behaves
                          authenticate a test     according to the API
                          user                    specification

  DEP-ST-10               Submit a valid test     Item and image metadata
                          item and images         are stored

  DEP-ST-11               Run an AI assessment    Assessment response
                          with a valid sample     includes the configured
                                                  model output

  DEP-ST-12               Test an invalid or      Request is rejected
                          unsupported image       with a controlled error

  DEP-ST-13               Test a low-confidence   Prediction is flagged
                          prediction              for review according to
                                                  configured logic

  DEP-ST-14               Test map display        Map renders with
                                                  required attribution

  DEP-ST-15               Test role-restricted    Unauthorized access is
                          endpoint                denied

  DEP-ST-16               Create and restore a    Data can be restored
                          test backup             into the test
                                                  environment
  -----------------------------------------------------------------------

Record the execution date, environment, software versions, tester,
actual result and evidence. Do not mark a test as passed until it has
been executed.

## 18. Troubleshooting

  -----------------------------------------------------------------------
  Symptom                 Possible cause          Checks and corrective
                                                  action
  ----------------------- ----------------------- -----------------------
  Python command not      Python is not installed Verify installation and
  found                   or is not on PATH       use the correct Python
                                                  launcher

  Virtual environment     PowerShell script       Verify the environment
  activation fails on     execution restriction   path; use an approved
  Windows                 or incorrect path       activation method or
                                                  invoke the
                                                  environment's Python
                                                  directly

  Dependency installation Incompatible            Check the supported
  fails                   Python/package versions version range and
                          or network issue        install from the
                                                  project's pinned
                                                  dependency file

  FastAPI cannot import   Incorrect working       Run from the backend
  the application         directory or module     directory and verify
                          path                    the ASGI import path

  Database connection     PostgreSQL is stopped   Check service status,
  refused                 or host/port is         host, port and firewall
                          incorrect               

  Database authentication Incorrect               Verify the application
  fails                   username/password or    role and environment
                          PostgreSQL              variable without
                          authentication          exposing the password
                          configuration           

  Relation or table does  Migrations have not     Verify the database URL
  not exist               been applied to the     and migration status,
                          configured database     then apply the
                                                  project's migrations

  Frontend cannot reach   Incorrect API base URL  Verify frontend
  backend                 or backend is           environment
                          unavailable             configuration and
                                                  backend health

  CORS error              Frontend origin is not  Add the exact
                          in the backend          development or
                          allowlist               deployment origin

  JWT validation fails    Wrong signing secret,   Check environment
                          algorithm or expired    consistency, token
                          token                   expiry and configured
                                                  algorithm

  Image upload is         File type, size or      Check accepted formats
  rejected                content validation      and configured upload
                          failed                  limit

  Model file not found    Incorrect model path or Verify the path and
                          missing artifact        deploy the correct
                                                  model artifact

  PyTorch cannot load     Architecture or package Verify model metadata,
  model                   mismatch, corrupted     code version and
                          weights or incompatible compatible dependencies
                          checkpoint              

  Inference is slow       CPU limits, large       Profile preprocessing
                          images or model         and inference; resize
                          complexity              according to the
                                                  validated preprocessing
                                                  pipeline

  Map tiles do not load   Network, tile URL or    Check browser network
                          tile-service policy     errors, tile
                          issue                   configuration and
                                                  attribution

  Disk usage grows        Uploaded images, logs,  Review retention,
  unexpectedly            datasets or backups     rotation and cleanup
                          accumulate              policies before
                                                  deleting any required
                                                  records
  -----------------------------------------------------------------------

## 19. Deployment and configuration checklist

### Development readiness

-   [ ] Required software installed and versions recorded.
-   [ ] Backend virtual environment created.
-   [ ] Backend dependencies installed from the project dependency file.
-   [ ] Frontend dependencies installed from the lock file.
-   [ ] PostgreSQL database and restricted application user created.
-   [ ] Local environment files configured and excluded from Git.
-   [ ] Database migrations applied.
-   [ ] Image-storage directory configured and writable by the
    application.
-   [ ] Model artifact path configured, if AI inference is enabled.
-   [ ] Frontend API URL configured.
-   [ ] CORS allowlist configured.
-   [ ] Local smoke tests executed and recorded.

### Demonstration or production readiness

-   [ ] Environment-specific credentials generated.
-   [ ] Debug and development reload disabled where appropriate.
-   [ ] HTTPS configured for non-local access.
-   [ ] Database access restricted.
-   [ ] JWT secret protected.
-   [ ] Role and record-level authorization tested.
-   [ ] Image upload validation and size limits tested.
-   [ ] Model version and evaluation evidence recorded.
-   [ ] OpenStreetMap attribution and tile-service terms checked.
-   [ ] Database and image backup procedures tested.
-   [ ] Logs reviewed for sensitive information.
-   [ ] Smoke tests completed.
-   [ ] Deployment version and rollback procedure recorded.

## 20. Rollback and recovery

If a release causes a critical failure:

1.  Stop or route traffic away from the faulty release.
2.  Record the release identifier, error details and affected workflows.
3.  Restore the last known working application version.
4.  Check whether the release changed the database schema.
5.  Do not blindly restore an old database backup over newer operational
    data.
6.  If a migration must be reversed, use a reviewed migration rollback
    or a tested database recovery procedure.
7.  Restore image storage and model artifacts only from matching,
    verified backups when required.
8.  Verify authentication, item submission, AI assessment, valuation,
    collection and handover workflows.
9.  Record the incident, recovery actions and follow-up fixes.

Database migrations should be designed and reviewed with rollback
implications in mind. A code rollback does not automatically reverse a
database migration or restore deleted image files.

## 21. Operational limitations and safeguards

-   Image-based identification and visible-condition assessment do not
    establish internal device condition or functionality.
-   AI outputs and valuations are provisional.
-   Physical inspection is required before a final offer is confirmed.
-   Customer approval is required before completing the purchase
    workflow.
-   Pricing rules and market references must be documented and
    maintained.
-   Dataset quality and representativeness affect model performance.
-   Collection, payment and partner handover integrations must not be
    represented as operational until implemented and tested.
-   Location data and customer information must be protected through
    appropriate access controls.

## 22. Open deployment decisions

The following decisions must be finalized by the team before a
production deployment:

1.  Exact Python, Node.js, PostgreSQL, PyTorch and OpenCV versions.
2.  Backend dependency lock and PostgreSQL driver.
3.  Database migration framework.
4.  Frontend build tool and production serving method.
5.  Hosting provider and deployment topology, if remote hosting is
    required.
6.  Domain name, HTTPS certificate and reverse-proxy configuration.
7.  Private image-storage mechanism and retention policy.
8.  Dataset source, permissions, class balance and versioning approach.
9.  Final model architecture, model artifact version and validated
    confidence threshold.
10. Map tile provider and any geocoding service.
11. JWT token lifecycle and account recovery implementation.
12. Backup frequency, retention period and recovery objectives.
13. Payment integration, if included in the implemented project scope.
14. Monitoring, alerting and production support responsibilities.

## 23. References to project documents

This guide should be read with the following project documents:

-   Document 01 -- Product Requirements Document (PRD).
-   Document 02 -- Software Requirements Specification (SRS).
-   Document 03 -- Technical Requirements Document (TRD).
-   Document 05 -- Application Flow (AppFlow).
-   Document 06 -- System Architecture Document.
-   Document 07 -- Database Design / Backend Schema.
-   Document 08 -- Backend API Specification.
-   Document 09 -- AI/ML Technical Document.
-   Document 10 -- UI/UX Specification.
-   Document 11 -- Test Plan & Test Cases.

## 24. Document status

This is a proposed deployment and configuration guide for the project.
Commands and configuration examples must be adapted to the actual
repository, selected dependency versions and deployment environment. All
setup, smoke-test, backup and recovery procedures must be executed and
verified by the team before being treated as operational.
