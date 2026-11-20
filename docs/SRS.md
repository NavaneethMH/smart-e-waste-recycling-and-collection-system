# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

## Smart E-Waste Recycling and Collection System

  -----------------------------------------------------------------------
  Document field                      Value
  ----------------------------------- -----------------------------------
  Project                             Smart E-Waste Recycling and
                                      Collection System

  Academic context                    BCS586 -- Mini Project

  Institution                         K. S. Institute of Technology

  Department                          Computer Science and Engineering

  Batch                               2027_CSE_23

  Version                             1.0

  Status                              Initial Draft -- Subject to Team
                                      and Guide Review

  Preceding document                  Product Requirements Document
                                      (PRD), Version 1.0
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## Document Control

### Purpose

This Software Requirements Specification defines the software behaviour,
interfaces, data requirements, constraints and acceptance conditions for
the Smart E-Waste Recycling and Collection System.

It translates the product-level requirements in the PRD into
requirements that can guide implementation and testing.

### Source Basis and Interpretation

The project scope is based on the team's BCS586 Synopsis and Zeroth
Review. The following implementation choices were selected for the
proposed build:

-   Frontend: React.js
-   Backend: Python FastAPI
-   Database: PostgreSQL
-   Image processing: OpenCV
-   Machine learning: PyTorch
-   Authentication: JWT
-   Maps: OpenStreetMap with Leaflet

The synopsis and review permit technologies such as Flask or FastAPI,
MySQL, OpenCV, TensorFlow or PyTorch, and Google Maps API or
OpenStreetMap. React.js, PostgreSQL, JWT and Leaflet are implementation
choices adopted for this documentation pack, not exact mandates from the
academic source documents.

The three visible-condition labels **Good, Mild and Damaged** are the
team's selected condition rubric. The source documents require a
consistent condition-assessment rubric but do not prescribe these exact
labels.

------------------------------------------------------------------------

## 1. Introduction

### 1.1 Purpose of the System

The system provides a web-based platform for submitting, identifying,
valuing and collecting electronic waste. It connects customers, informal
e-waste collectors, administrators and authorized recycling or
refurbishment partners.

Customers submit item details and multi-angle images. The system
predicts the e-waste category and visible physical condition, then
generates a provisional purchase estimate using configured valuation
rules and available pricing information. Customers can review the
estimate and request collection. Physical inspection and customer
approval are required before the final purchase value is confirmed.

The system also supports collector registration, collection-request
management, item records, transfer tracking, payment or incentive
status, and digital handover records.

### 1.2 Scope

The software shall provide:

1.  User registration, authentication and role-based access.
2.  E-waste item submission and multi-angle image upload.
3.  Image quality checks and image preprocessing.
4.  E-waste category prediction.
5.  Visible-condition classification.
6.  Provisional valuation using transparent rules and available pricing
    inputs.
7.  Offer review and customer confirmation of interest.
8.  Collection request and pickup coordination.
9.  Collector assignment and status updates.
10. Physical inspection and final offer recording.
11. Customer approval of the final offer.
12. Payment-status and incentive-status recording.
13. Authorized partner management and material handover records.
14. Location-based support for collection planning.
15. Administrative monitoring and manual review of uncertain
    predictions.

### 1.3 Out of Scope for the Initial Prototype

The following are not required for the initial prototype:

-   Blockchain transaction processing.
-   Automated internal hardware diagnostics.
-   A conversational AI chatbot.
-   Fully automated route optimization.
-   A dedicated native Android or iOS application.
-   Guaranteed live market prices.
-   Automatic final purchase confirmation based only on photographs.
-   Automated repair or refurbishment operations.

### 1.4 Definitions and Abbreviations

  -----------------------------------------------------------------------
  Term                                Meaning
  ----------------------------------- -----------------------------------
  E-waste                             Discarded electrical or electronic
                                      equipment

  PRD                                 Product Requirements Document

  SRS                                 Software Requirements Specification

  AI                                  Artificial Intelligence

  ML                                  Machine Learning

  CV                                  Computer Vision

  API                                 Application Programming Interface

  JWT                                 JSON Web Token

  UI                                  User Interface

  DB                                  Database

  Provisional estimate                An indicative value generated
                                      before physical inspection

  Final offer                         Offer recorded after physical
                                      inspection

  Handover                            Recorded transfer of collected
                                      material to another responsible
                                      party

  Collector                           Registered individual who manages
                                      or performs e-waste collection

  Partner                             Authorized recycling or
                                      refurbishment organization
  -----------------------------------------------------------------------

### 1.5 Intended Users of this Document

-   Project team members
-   Project guide and reviewers
-   Frontend developers
-   Backend developers
-   AI/ML developers
-   Database designers
-   Testers and evaluators

------------------------------------------------------------------------

## 2. Overall Description

### 2.1 Product Perspective

The system is a modular web application composed of:

1.  **Frontend layer:** React.js user interface for customers,
    collectors, administrators and partner-facing workflows.
2.  **Backend layer:** FastAPI services implementing authentication,
    item management, valuation, collection, inspection and traceability
    workflows.
3.  **Database layer:** PostgreSQL persistence for users, items,
    predictions, offers, collection requests, partners and handover
    records.
4.  **AI inference layer:** PyTorch model and OpenCV-based image
    preprocessing.
5.  **Location layer:** OpenStreetMap and Leaflet for displaying pickup
    and partner locations.

The frontend communicates with the backend through REST APIs. The
backend coordinates database operations and invokes the AI inference
component when an item is submitted for image analysis.

### 2.2 System Context

``` text
Customer / Collector / Admin / Partner
                 |
                 v
          React Web Client
                 |
             REST API
                 |
             FastAPI
       __________|____________
      |          |            |
      v          v            v
 PostgreSQL   AI Inference   Map Services
 Database     PyTorch       OpenStreetMap
              OpenCV        / Leaflet
      |
      v
Offers, Requests, Inspections,
Payments, Incentives, Handovers
```

### 2.3 User Classes

  -------------------------------------------------------------------------
  User class                Description             Main permissions
  ------------------------- ----------------------- -----------------------
  Customer                  Submits e-waste and     Manage own submissions,
                            requests collection     offers and requests

  Collector                 Handles collection      View assigned requests
                            assignments and         and update permitted
                            material records        collection records

  Administrator             Operates and supervises Manage users, rules,
                            the platform            requests, partners and
                                                    reviews

  Recycling/refurbishment   Receives transferred    View relevant transfers
  partner                   material                and confirm receipt
  -------------------------------------------------------------------------

The precise partner login workflow may be implemented as a dedicated
role or as an administrator-managed partner record for the initial
prototype. This is an implementation decision to confirm before
development.

### 2.4 Operating Environment

**Client environment** - Modern desktop or mobile web browser. -
Internet connection. - Smartphone or digital camera for capturing item
images.

**Server environment** - Windows or Linux development/deployment
environment. - Python 3.x runtime. - FastAPI application server. -
PostgreSQL database. - PyTorch and OpenCV dependencies.

**AI development environment** - CPU-capable inference where
practical. - Optional supported NVIDIA GPU acceleration where
available. - Image dataset stored in an organized and versioned
structure.

### 2.5 Design and Implementation Constraints

-   Photographs can show visible condition but cannot reliably establish
    internal damage or functionality.
-   Image predictions must be treated as estimates.
-   Final valuation requires physical inspection and customer approval.
-   Dataset categories, image quality and class balance influence model
    performance.
-   The initial prototype should use transparent, configurable valuation
    rules.
-   Map functionality depends on location data and service availability.
-   The synopsis does not prescribe a fixed dataset or validated pricing
    source; these must be selected, documented and checked by the team.

### 2.6 Assumptions and Dependencies

-   Users have access to a browser and internet connection.
-   Customers can provide images and available device details.
-   Collectors can access assigned collection information.
-   The team will create or source a labelled dataset.
-   Valuation rules and available market or partner data will be
    configured.
-   Physical inspection can be carried out before final offer
    confirmation.
-   Authorized recycling or refurbishment partners can be identified.
-   Map services are available when location functionality is used.

------------------------------------------------------------------------

## 3. Functional Requirements

Requirement priorities: - **Must:** Required for the core prototype
workflow. - **Should:** Important, but may be implemented after the core
workflow. - **Could:** Optional improvement if time permits.

### 3.1 Authentication and User Management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-001              The system shall allow  Must
                          a customer to create an 
                          account using the       
                          required registration   
                          details.                

  SRS-FR-002              The system shall        Must
                          authenticate registered 
                          users before granting   
                          access to protected     
                          functions.              

  SRS-FR-003              The system shall        Must
                          support the user roles  
                          Customer, Collector and 
                          Administrator.          

  SRS-FR-004              The system shall        Must
                          enforce role-based      
                          authorization for       
                          protected operations.   

  SRS-FR-005              The system shall allow  Should
                          users to view and       
                          update permitted        
                          profile information.    

  SRS-FR-006              The system shall        Must
                          securely store password 
                          hashes rather than      
                          plaintext passwords.    

  SRS-FR-007              The system shall issue  Must
                          and validate JWT access 
                          tokens for              
                          authenticated API       
                          access.                 
  -----------------------------------------------------------------------

### 3.2 E-Waste Submission and Image Upload

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-008              The system shall allow  Must
                          a customer to create an 
                          e-waste submission.     

  SRS-FR-009              The system shall        Must
                          collect available item  
                          details, including      
                          device model or         
                          specifications where    
                          provided.               

  SRS-FR-010              The system shall accept Must
                          multiple images         
                          representing different  
                          views of the same item. 

  SRS-FR-011              The system shall        Must
                          support whole-device    
                          images and close-up     
                          images of visible       
                          damage.                 

  SRS-FR-012              The system shall        Must
                          validate uploaded file  
                          type and configured     
                          file-size limits.       

  SRS-FR-013              The system shall store  Must
                          image references        
                          associated with the     
                          relevant item           
                          submission.             

  SRS-FR-014              The system should       Should
                          provide image capture   
                          guidance to customers.  

  SRS-FR-015              The system should check Should
                          image quality before    
                          submitting images for   
                          prediction.             
  -----------------------------------------------------------------------

### 3.3 AI-Based Identification and Condition Assessment

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-016              The system shall        Must
                          preprocess submitted    
                          images before model     
                          inference.              

  SRS-FR-017              The system shall        Must
                          predict an e-waste      
                          category from the       
                          submitted images.       

  SRS-FR-018              The system shall assess Must
                          visible physical        
                          condition from the      
                          submitted images.       

  SRS-FR-019              The initial condition   Must
                          output shall use the    
                          labels Good, Mild and   
                          Damaged.                

  SRS-FR-020              The system shall retain Must
                          the model prediction    
                          and available           
                          confidence information  
                          for the submission.     

  SRS-FR-021              The system shall        Should
                          identify predictions    
                          that fall below a       
                          configured confidence   
                          threshold for manual    
                          review.                 

  SRS-FR-022              The system shall allow  Should
                          an authorized           
                          administrator or        
                          reviewer to record a    
                          corrected category or   
                          condition when manual   
                          review is supported.    

  SRS-FR-023              The system shall not    Must
                          represent image-based   
                          condition predictions   
                          as proof of internal    
                          functionality.          
  -----------------------------------------------------------------------

### 3.4 Provisional Valuation

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-024              The system shall use    Must
                          the predicted category  
                          as an input to          
                          provisional valuation.  

  SRS-FR-025              The system shall use    Must
                          visible condition as an 
                          input to provisional    
                          valuation.              

  SRS-FR-026              The system shall        Should
                          support user-provided   
                          model/specifications    
                          where available.        

  SRS-FR-027              The system shall        Should
                          support weight or       
                          quantity as valuation   
                          inputs where relevant.  

  SRS-FR-028              The system shall        Must
                          calculate an estimate   
                          using configured        
                          pricing rules and       
                          available market or     
                          partner data.           

  SRS-FR-029              The system shall record Should
                          the provisional         
                          estimate and the inputs 
                          or rule version used to 
                          generate it.            

  SRS-FR-030              The system shall        Must
                          clearly identify the    
                          displayed amount as a   
                          provisional estimate.   

  SRS-FR-031              The system shall not    Must
                          guarantee the           
                          provisional estimate as 
                          the final purchase      
                          price.                  
  -----------------------------------------------------------------------

### 3.5 Offer Review and Customer Decision

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-032              The system shall        Must
                          display the predicted   
                          category, visible       
                          condition and           
                          provisional estimate to 
                          the customer.           

  SRS-FR-033              The system shall allow  Must
                          the customer to confirm 
                          interest in proceeding  
                          with the offer.         

  SRS-FR-034              The system shall record Must
                          the customer's response 
                          and its timestamp.      

  SRS-FR-035              The system shall allow  Should
                          a customer to decline   
                          or withdraw a request   
                          where the workflow      
                          status permits.         
  -----------------------------------------------------------------------

### 3.6 Collection and Collector Management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-036              The system shall allow  Must
                          a customer to submit a  
                          collection request for  
                          an eligible item.       

  SRS-FR-037              The system shall record Must
                          the pickup address or   
                          location details        
                          supplied by the         
                          customer.               

  SRS-FR-038              The system shall allow  Must
                          an administrator or     
                          authorized process to   
                          assign a collector to a 
                          collection request.     

  SRS-FR-039              The system shall allow  Must
                          collectors to view      
                          collection requests     
                          assigned to them.       

  SRS-FR-040              The system shall allow  Must
                          collectors to update    
                          permitted collection    
                          statuses.               

  SRS-FR-041              The system shall record Must
                          collection completion   
                          details.                

  SRS-FR-042              The system should       Should
                          display pickup and      
                          partner locations on a  
                          map where location data 
                          is available.           
  -----------------------------------------------------------------------

### 3.7 Physical Inspection and Final Offer

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-043              The system shall        Must
                          support recording the   
                          result of a physical    
                          inspection.             

  SRS-FR-044              The system shall allow  Must
                          an authorized user to   
                          record the final        
                          inspected offer.        

  SRS-FR-045              The system shall        Must
                          distinguish the final   
                          offer from the          
                          provisional estimate.   

  SRS-FR-046              The system shall obtain Must
                          and record customer     
                          approval of the final   
                          offer before purchase   
                          completion.             

  SRS-FR-047              The system shall        Must
                          prevent purchase        
                          completion when the     
                          required final approval 
                          has not been recorded.  
  -----------------------------------------------------------------------

### 3.8 Payment and Incentive Records

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-048              The system shall        Must
                          maintain the payment    
                          status associated with  
                          a completed purchase.   

  SRS-FR-049              The system shall        Should
                          maintain applicable     
                          collector incentive     
                          records or status.      

  SRS-FR-050              The system shall allow  Must
                          authorized users to     
                          update payment or       
                          incentive status.       

  SRS-FR-051              The system shall retain Should
                          relevant status history 
                          for audit and review.   
  -----------------------------------------------------------------------

A payment gateway is not assumed by this specification. The initial
prototype may record payment status without processing a real online
payment.

### 3.9 Partner and Handover Management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-052              The system shall        Must
                          maintain records of     
                          authorized recycling or 
                          refurbishment partners. 

  SRS-FR-053              The system shall record Must
                          the receiving partner   
                          for a material          
                          transfer.               

  SRS-FR-054              The system shall create Must
                          a digital handover      
                          record for a transfer.  

  SRS-FR-055              The system shall record Must
                          transfer date, item or  
                          material details and    
                          handover status.        

  SRS-FR-056              The system shall        Should
                          support recording       
                          partner receipt         
                          confirmation.           

  SRS-FR-057              The system shall retain Must
                          the collection and      
                          transfer history        
                          associated with an      
                          item.                   
  -----------------------------------------------------------------------

### 3.10 Administration and Review

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SRS-FR-058              The system shall        Must
                          provide administrative  
                          functions for managing  
                          user and collector      
                          records.                

  SRS-FR-059              The system shall allow  Must
                          authorized              
                          administrators to       
                          configure e-waste       
                          categories and          
                          valuation rules.        

  SRS-FR-060              The system shall allow  Should
                          authorized review of    
                          uncertain AI            
                          predictions.            

  SRS-FR-061              The system shall allow  Must
                          administrators to       
                          monitor collection      
                          requests and their      
                          statuses.               

  SRS-FR-062              The system shall allow  Must
                          administrators to       
                          maintain partner        
                          records.                

  SRS-FR-063              The system shall        Must
                          provide access to       
                          relevant handover and   
                          transaction records.    
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 4. External Interface Requirements

### 4.1 User Interface Requirements

The web interface shall:

-   Be responsive for desktop and mobile browsers.
-   Provide role-appropriate navigation.
-   Provide forms for registration and item submission.
-   Support multiple image selection and upload.
-   Display AI category and condition predictions.
-   Clearly label provisional estimates.
-   Display collection and transaction statuses.
-   Provide collector and administrator dashboards appropriate to their
    roles.
-   Provide clear validation and error messages.

### 4.2 Frontend-to-Backend Interface

The React frontend shall communicate with FastAPI through REST APIs
using JSON for structured data and multipart form data for image
uploads.

The API shall: - Validate incoming requests. - Return appropriate HTTP
status codes. - Use a consistent response structure. - Enforce
authentication and authorization on protected routes. - Avoid exposing
sensitive internal errors to users.

### 4.3 AI Inference Interface

The backend shall pass validated image references or image data to the
AI inference component.

The inference component shall return: - Predicted e-waste category. -
Predicted visible-condition label. - Available confidence scores. -
Model identifier or version where practical. - Error or review status
when inference cannot be completed.

The inference output is an assessment of image-visible characteristics,
not a functional hardware test.

### 4.4 Database Interface

The FastAPI backend shall use a PostgreSQL database to persist
application records.

Database access shall be performed through a controlled data-access
layer. The frontend shall not connect directly to PostgreSQL.

### 4.5 Map Interface

The application shall use OpenStreetMap data displayed through Leaflet
for map-based views where implemented.

Location features shall use coordinates or address information supplied
or permitted by the user. The system shall not require map functionality
for core item submission and valuation.

### 4.6 Hardware Interface

The application shall accept digital images captured using a smartphone
or digital camera and uploaded through a web browser.

No dedicated hardware integration is required for the initial prototype.

------------------------------------------------------------------------

## 5. Use Cases

### 5.1 Actor List

  -----------------------------------------------------------------------
  Actor                               Description
  ----------------------------------- -----------------------------------
  Customer                            Submits items, reviews estimates
                                      and requests collection

  Collector                           Manages collection assignments and
                                      records collected materials

  Administrator                       Manages platform operations and
                                      reviews

  Partner representative              Confirms receipt of transferred
                                      material, if partner access is
                                      implemented

  AI inference service                Predicts category and visible
                                      condition
  -----------------------------------------------------------------------

### 5.2 Use Case UC-01: Register and Log In

**Primary actor:** Customer or Collector\
**Precondition:** User does not have an active authenticated session.

**Main flow:** 1. User opens the registration or login page. 2. User
provides the required details. 3. System validates the submitted
information. 4. For registration, system creates the account and
securely stores the password hash. 5. For login, system verifies the
credentials. 6. System issues an authentication token after successful
login. 7. User is directed to the appropriate dashboard.

**Alternative flows:** - Invalid fields: system displays validation
errors. - Incorrect credentials: system rejects login. - Existing
account: system prevents duplicate registration according to the
configured account policy.

**Postcondition:** User account is created or an authenticated session
is established.

### 5.3 Use Case UC-02: Submit E-Waste Item

**Primary actor:** Customer\
**Precondition:** Customer is authenticated.

**Main flow:** 1. Customer opens the item submission page. 2. Customer
enters available item details. 3. Customer uploads multiple images. 4.
System validates the input and uploaded files. 5. System stores the
submission and image references. 6. System initiates image analysis. 7.
System displays the submission status.

**Alternative flows:** - Missing required details: system requests
correction. - Invalid image type or excessive file size: system rejects
the file and explains the issue. - Poor image quality: system requests a
clearer image where quality checking is implemented. - Inference
failure: system records the failure and provides a manual-review or
retry path.

**Postcondition:** Item submission is stored and is awaiting or has
completed analysis.

### 5.4 Use Case UC-03: Identify Category and Visible Condition

**Primary actor:** AI inference service\
**Supporting actor:** Customer\
**Precondition:** Valid item images are available.

**Main flow:** 1. Backend retrieves the submitted images. 2. Image
preprocessing is performed. 3. Model inference predicts the e-waste
category. 4. Model inference predicts visible condition. 5. System
stores prediction outputs and available confidence values. 6. System
checks whether the prediction requires manual review. 7. System makes
the result available to the application.

**Alternative flows:** - Model unavailable: system records an inference
error. - Low confidence: system flags the prediction for review. -
Invalid image: system rejects or excludes the image according to
validation rules.

**Postcondition:** Prediction is stored or the submission is marked for
review.

### 5.5 Use Case UC-04: Generate and Review Provisional Estimate

**Primary actor:** Customer\
**Supporting actor:** Valuation module\
**Precondition:** Category and condition predictions or approved manual
values are available.

**Main flow:** 1. System retrieves category, condition and available
item details. 2. Valuation module retrieves applicable pricing rules and
available pricing inputs. 3. Module calculates a provisional estimate.
4. System stores the estimate and its relevant calculation inputs. 5.
System displays the provisional estimate to the customer. 6. Customer
confirms interest or declines.

**Alternative flows:** - Missing pricing rule: system marks the estimate
unavailable or sends it for administrative review. - Uncertain
prediction: estimate is withheld or marked pending review according to
configured policy. - Customer declines: submission is closed or marked
declined.

**Postcondition:** Provisional estimate and customer response are
recorded.

### 5.6 Use Case UC-05: Request and Assign Collection

**Primary actor:** Customer\
**Supporting actor:** Administrator or authorized assignment process\
**Precondition:** Customer has confirmed interest in proceeding.

**Main flow:** 1. Customer requests collection. 2. Customer provides
pickup location and available scheduling details. 3. System creates a
collection request. 4. Administrator or authorized process assigns a
collector. 5. System makes the assignment visible to the collector. 6.
Collector reviews the request.

**Alternative flows:** - Invalid or incomplete pickup details: system
requests correction. - No collector available: request remains pending
assignment. - Request withdrawn: system updates the request status where
permitted.

**Postcondition:** Collection request is stored and pending or assigned.

### 5.7 Use Case UC-06: Complete Collection

**Primary actor:** Collector\
**Precondition:** Collector is authenticated and has an assigned
collection request.

**Main flow:** 1. Collector views the assigned request. 2. Collector
proceeds to the pickup location. 3. Collector performs the collection
activity. 4. Collector updates the collection status. 5. Collector
records relevant item or quantity details. 6. System stores the
collection completion information.

**Alternative flows:** - Customer unavailable: collector records an
unsuccessful attempt. - Item unavailable or materially different:
collector records the exception for review. - Collection cancelled:
system updates the request status.

**Postcondition:** Collection outcome is recorded.

### 5.8 Use Case UC-07: Inspect Item and Confirm Final Offer

**Primary actor:** Authorized inspector or administrator\
**Supporting actor:** Customer\
**Precondition:** Item is available for physical inspection.

**Main flow:** 1. Authorized person inspects the item physically. 2.
Inspector records inspection findings. 3. Inspector records the final
offer. 4. System presents the final offer to the customer. 5. Customer
approves or rejects the final offer. 6. System records the customer's
decision. 7. Purchase completion is permitted only after approval.

**Alternative flows:** - Customer rejects the final offer: purchase is
not completed. - Inspection identifies a material discrepancy: final
offer is adjusted and presented again. - Inspection is incomplete: item
remains pending inspection.

**Postcondition:** Inspection and customer decision are recorded.

### 5.9 Use Case UC-08: Transfer Material to Partner

**Primary actor:** Collector or Administrator\
**Supporting actor:** Recycling/refurbishment partner\
**Precondition:** Material has been collected and a receiving partner is
identified.

**Main flow:** 1. Authorized user selects the receiving partner. 2. User
records material and transfer details. 3. System creates a handover
record. 4. Partner receipt is recorded when confirmation is available.
5. System updates the transfer status. 6. Transfer history remains
associated with the item or collection record.

**Alternative flows:** - Partner unavailable: transfer remains
pending. - Receipt disputed: record is flagged for administrative
resolution.

**Postcondition:** Transfer and handover details are stored.

------------------------------------------------------------------------

## 6. Business Rules

  -----------------------------------------------------------------------
  ID                                  Business rule
  ----------------------------------- -----------------------------------
  BR-001                              Image-based identification shall
                                      assess item category and visible
                                      condition only.

  BR-002                              The initial visible-condition
                                      labels shall be Good, Mild and
                                      Damaged.

  BR-003                              A visible-condition label shall not
                                      be interpreted as confirmation that
                                      the device works.

  BR-004                              A provisional estimate shall be
                                      calculated using category, visible
                                      condition and configured available
                                      pricing inputs.

  BR-005                              A provisional estimate shall not be
                                      represented as a guaranteed
                                      purchase price.

  BR-006                              Final valuation shall follow
                                      physical inspection.

  BR-007                              Purchase completion shall require
                                      customer approval of the final
                                      offer.

  BR-008                              Uncertain or low-confidence
                                      predictions may be flagged for
                                      manual review.

  BR-009                              Collection and transfer activities
                                      shall be recorded.

  BR-010                              Material transfers shall identify
                                      the receiving partner when the
                                      partner is known.

  BR-011                              Access to protected functions shall
                                      be restricted by user role.

  BR-012                              Payment and incentive statuses
                                      shall be recorded separately from
                                      the AI prediction and valuation
                                      process.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 7. Data Requirements

### 7.1 Main Data Entities

The following entities are logical requirements for the system. The
final physical database schema, column types, indexes and constraints
will be defined in the Database Design Document.

  -----------------------------------------------------------------------
  Entity                  Purpose                 Example attributes
  ----------------------- ----------------------- -----------------------
  User                    Stores account          user ID, name, email,
                          information             password hash, role,
                                                  account status

  Customer Profile        Stores                  user ID, contact
                          customer-specific       details
                          details                 

  Collector Profile       Stores collector        user ID, contact
                          information             details,
                                                  availability/status

  E-Waste Item            Stores submitted device item ID, customer ID,
                          details                 category, model,
                                                  description,
                                                  quantity/weight

  Item Image              Stores image references image ID, item ID,
                                                  storage path, image
                                                  type, upload timestamp

  AI Prediction           Stores model outputs    prediction ID, item ID,
                                                  category, condition,
                                                  confidence, model
                                                  version

  Valuation Rule          Stores configurable     rule ID, category,
                          pricing rules           condition, rate or
                                                  adjustment, effective
                                                  status

  Provisional Offer       Stores estimated        offer ID, item ID,
                          purchase value          amount, rule reference,
                                                  creation timestamp

  Collection Request      Stores pickup requests  request ID, item ID,
                                                  customer ID, collector
                                                  ID, pickup location,
                                                  status

  Inspection              Stores physical         inspection ID, item ID,
                          inspection information  inspector ID, findings,
                                                  inspection timestamp

  Final Offer             Stores post-inspection  final offer ID, item
                          offer                   ID, amount, approval
                                                  status

  Payment Record          Stores payment status   payment ID, item ID,
                                                  amount, status,
                                                  timestamp

  Incentive Record        Stores collector        incentive ID, collector
                          incentive information   ID, amount or basis,
                                                  status

  Partner                 Stores authorized       partner ID, name, type,
                          partner information     address, contact
                                                  details

  Handover Record         Stores material         handover ID, item ID,
                          transfer details        partner ID, collector
                                                  ID, date, status

  Status History          Stores relevant         record ID, entity type,
                          workflow changes        entity ID, old status,
                                                  new status, timestamp
  -----------------------------------------------------------------------

### 7.2 Data Validation

-   Required fields shall be checked before records are created.
-   Email addresses shall follow a valid format.
-   Uploaded files shall be checked against allowed file types and
    configured size limits.
-   Monetary values shall be non-negative and use a consistent currency.
-   Coordinates, where collected, shall be within valid geographic
    ranges.
-   Foreign-key relationships shall prevent references to nonexistent
    records.
-   Status changes shall follow permitted workflow transitions.
-   Prediction labels shall match the configured category and condition
    labels.

### 7.3 Data Retention and Access

-   Users shall access only records permitted by their roles.
-   Customers shall access their own submissions, offers and collection
    information.
-   Collectors shall access requests assigned to them and records needed
    for their work.
-   Administrative access shall be restricted to authorized accounts.
-   Image access shall be controlled and shall not be made public by
    default.
-   Retention periods and deletion policies must be decided by the
    project team before production deployment.

------------------------------------------------------------------------

## 8. Workflow and Status Requirements

### 8.1 Item Submission Status

Suggested statuses:

-   `SUBMITTED`
-   `IMAGE_VALIDATION_PENDING`
-   `ANALYSIS_PENDING`
-   `ANALYSIS_COMPLETED`
-   `MANUAL_REVIEW_REQUIRED`
-   `ESTIMATE_AVAILABLE`
-   `CLOSED`

### 8.2 Collection Request Status

Suggested statuses:

-   `REQUESTED`
-   `PENDING_ASSIGNMENT`
-   `ASSIGNED`
-   `ACCEPTED`
-   `PICKUP_IN_PROGRESS`
-   `COLLECTED`
-   `UNSUCCESSFUL`
-   `CANCELLED`

### 8.3 Offer Status

Suggested statuses:

-   `PROVISIONAL`
-   `CUSTOMER_INTEREST_CONFIRMED`
-   `INSPECTION_PENDING`
-   `FINAL_OFFER_ISSUED`
-   `APPROVED`
-   `REJECTED`
-   `PURCHASE_COMPLETED`

### 8.4 Handover Status

Suggested statuses:

-   `PENDING_TRANSFER`
-   `TRANSFERRED`
-   `RECEIVED`
-   `DISPUTED`

These are proposed implementation enums. The team should finalize exact
transitions in the workflow and database design documents.

------------------------------------------------------------------------

## 9. Non-Functional Requirements

### 9.1 Performance

  -----------------------------------------------------------------------
  ID                                  Requirement
  ----------------------------------- -----------------------------------
  SRS-NFR-001                         The interface shall provide
                                      feedback for long-running
                                      operations such as image upload and
                                      inference.

  SRS-NFR-002                         The system shall process images
                                      within a practical time for the
                                      selected hardware and model.

  SRS-NFR-003                         Database operations shall preserve
                                      consistency when multiple users
                                      interact with related records.

  SRS-NFR-004                         Performance shall be measured
                                      during testing rather than assumed
                                      from design alone.
  -----------------------------------------------------------------------

### 9.2 Security

  -----------------------------------------------------------------------
  ID                                  Requirement
  ----------------------------------- -----------------------------------
  SRS-NFR-005                         Passwords shall be stored using a
                                      secure password-hashing algorithm.

  SRS-NFR-006                         Protected API endpoints shall
                                      require valid authentication.

  SRS-NFR-007                         The backend shall enforce
                                      role-based authorization.

  SRS-NFR-008                         User input shall be validated
                                      before processing or persistence.

  SRS-NFR-009                         Uploaded files shall be validated
                                      and stored using controlled file
                                      access.

  SRS-NFR-010                         Sensitive information shall not be
                                      included in ordinary application
                                      logs.
  -----------------------------------------------------------------------

### 9.3 Usability and Accessibility

  -----------------------------------------------------------------------
  ID                                  Requirement
  ----------------------------------- -----------------------------------
  SRS-NFR-011                         The application shall provide a
                                      responsive interface for desktop
                                      and mobile browsers.

  SRS-NFR-012                         Forms shall provide understandable
                                      labels and validation messages.

  SRS-NFR-013                         Provisional estimates and final
                                      offers shall be visually
                                      distinguishable.

  SRS-NFR-014                         The application shall display clear
                                      workflow statuses to relevant
                                      users.
  -----------------------------------------------------------------------

### 9.4 Reliability and Maintainability

  -----------------------------------------------------------------------
  ID                                  Requirement
  ----------------------------------- -----------------------------------
  SRS-NFR-015                         Failed inference shall not silently
                                      create a valid prediction record.

  SRS-NFR-016                         Uncertain predictions shall support
                                      a review path.

  SRS-NFR-017                         The application shall maintain
                                      consistent records of collection
                                      and handover changes.

  SRS-NFR-018                         Frontend, backend, database and AI
                                      components shall have defined
                                      interfaces.

  SRS-NFR-019                         Valuation rules shall be
                                      configurable independently of model
                                      training.
  -----------------------------------------------------------------------

### 9.5 Portability and Scalability

  -----------------------------------------------------------------------
  ID                                  Requirement
  ----------------------------------- -----------------------------------
  SRS-NFR-020                         The application shall be deployable
                                      in a supported Windows or Linux
                                      environment.

  SRS-NFR-021                         The design shall allow additional
                                      e-waste categories to be
                                      introduced.

  SRS-NFR-022                         The AI model shall be replaceable
                                      without redesigning the complete
                                      application.

  SRS-NFR-023                         The system shall support adding new
                                      collectors and partner records.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 10. AI/ML Data and Model Requirements

### 10.1 Initial Category Scope

The project review lists common categories such as:

-   Phones
-   Computers
-   TVs
-   Cables
-   Appliances

The final category list must be fixed by the team before dataset
labelling and model training. The list above is the source-supported
starting scope, not a claim that the final dataset already contains
these classes.

### 10.2 Condition Labels

  -----------------------------------------------------------------------
  Label                               Definition for dataset annotation
  ----------------------------------- -----------------------------------
  Good                                Little or no visible external
                                      damage

  Mild                                Minor scratches, dents, cracks or
                                      visible wear

  Damaged                             Major visible damage, broken
                                      components or severe deformation
  -----------------------------------------------------------------------

The team shall document annotation examples and edge cases so that
different annotators apply the labels consistently.

### 10.3 Dataset Requirements

-   Collect or source labelled e-waste images.
-   Include multiple angles and visible conditions.
-   Include whole-device and close-up images.
-   Check image quality.
-   Check class balance.
-   Maintain separate training, validation and test sets.
-   Avoid placing images of the same physical device in different data
    splits.
-   Record dataset source and permitted usage.

### 10.4 Model Output

A prediction result should contain, at minimum:

-   Item or submission identifier.
-   Predicted category.
-   Predicted visible-condition label.
-   Available confidence values.
-   Model version.
-   Prediction timestamp.
-   Prediction or review status.

### 10.5 Evaluation

The AI model shall be evaluated using:

-   Accuracy
-   Precision
-   Recall
-   F1-score
-   Confusion matrix

Valuation quality shall be evaluated separately using the difference
between provisional estimates and final inspected offers. Model
classification performance shall not be used as a substitute for
valuation evaluation.

------------------------------------------------------------------------

## 11. Valuation Requirements

### 11.1 Inputs

The valuation module may use:

-   Predicted category.
-   Predicted visible condition.
-   User-provided model/specifications where available.
-   Weight or quantity where relevant.
-   Configured price rules.
-   Available market or partner pricing data.
-   Physical inspection outcome for final pricing.

### 11.2 Processing

1.  Receive category and condition information.
2.  Validate required valuation inputs.
3.  Retrieve the applicable pricing rule.
4.  Calculate a provisional estimate.
5.  Store the estimate and relevant inputs.
6.  Display the estimate with a provisional label.
7.  After physical inspection, record the final offer.
8.  Obtain customer approval before purchase completion.

### 11.3 Missing Pricing Data

If no applicable pricing rule or pricing reference is available, the
system shall not invent a guaranteed value. The submission should be
marked for manual review or handled using a team-approved fallback
policy.

------------------------------------------------------------------------

## 12. API-Level Requirements

The detailed API contract will be defined in the Backend API
Specification. The following logical API groups are required.

  -----------------------------------------------------------------------
  API group                           Main operations
  ----------------------------------- -----------------------------------
  Authentication                      Register, login, current-user
                                      details

  Users                               View and update permitted profile
                                      information

  Items                               Create submission, retrieve
                                      submission, list own submissions

  Images                              Upload and retrieve authorized
                                      image references

  Predictions                         Request analysis, retrieve
                                      prediction, submit review

  Valuation                           Generate and retrieve provisional
                                      estimate

  Offers                              Review, accept interest, reject,
                                      record final offer, approve/reject
                                      final offer

  Collections                         Create request, list requests,
                                      assign collector, update status

  Inspections                         Create and retrieve inspection
                                      records

  Payments                            Record and retrieve payment status

  Collectors                          Manage collector profile and
                                      assigned requests

  Partners                            Create, update and retrieve partner
                                      records

  Handovers                           Create transfer record, update
                                      receipt status, retrieve history

  Administration                      Manage categories, valuation rules
                                      and operational records
  -----------------------------------------------------------------------

All protected API operations shall enforce authentication and role-based
authorization.

------------------------------------------------------------------------

## 13. Error Handling Requirements

The application shall handle, at minimum:

  -----------------------------------------------------------------------
  Error condition                     Expected system behaviour
  ----------------------------------- -----------------------------------
  Invalid login credentials           Return an authentication error
                                      without revealing sensitive details

  Expired or invalid token            Reject protected request and
                                      require authentication

  Invalid image format                Reject upload and explain accepted
                                      formats

  Image exceeds size limit            Reject upload and display
                                      configured limit

  Poor image quality                  Request a replacement image when
                                      quality validation is available

  AI inference failure                Record failure and provide retry or
                                      manual-review path

  Low-confidence prediction           Mark for manual review according to
                                      configured threshold

  Missing valuation rule              Do not invent a price; mark for
                                      review or configured fallback

  Unauthorized role action            Reject request

  Invalid status transition           Reject update and preserve existing
                                      status

  Database failure                    Return a safe error and avoid
                                      reporting an uncommitted operation
                                      as successful

  Map service unavailable             Keep core submission and
                                      collection-record workflows usable
                                      without the map
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 14. Verification and Acceptance Criteria

### 14.1 Functional Acceptance

The system shall pass tests demonstrating that:

1.  A customer can register and authenticate.
2.  A customer can submit an e-waste item with multiple images.
3.  The backend validates and stores permitted image files.
4.  The AI component returns a category prediction for supported inputs.
5.  The AI component returns one of Good, Mild or Damaged for supported
    inputs.
6.  Prediction outputs and available confidence values are stored.
7.  Uncertain predictions can be flagged for manual review.
8.  The valuation module generates a provisional estimate using
    configured inputs.
9.  The interface clearly identifies the estimate as provisional.
10. A customer can confirm interest and request collection.
11. A collector can view and update assigned requests.
12. Physical inspection information and a final offer can be recorded.
13. Purchase completion is blocked until customer approval is recorded.
14. Payment and applicable incentive statuses can be maintained.
15. A material handover to a partner can be recorded.
16. Relevant users can view permitted item and transfer history.
17. Unauthorized users cannot access protected records or operations.

### 14.2 AI Acceptance

-   Dataset labels are documented.
-   Training, validation and test splits are maintained.
-   The test set is kept separate from model training.
-   Classification metrics are calculated and reported.
-   Actual performance values are measured and not assumed.
-   The model's visible-condition output is not represented as a
    hardware functionality test.

### 14.3 Valuation Acceptance

-   Valuation rules and data inputs are documented.
-   Provisional estimates are stored separately from final offers.
-   Final offers are based on recorded physical inspection.
-   Customer approval is recorded before purchase completion.
-   Valuation error is measured against final inspected offers.

### 14.4 Workflow Acceptance

-   Collection status changes are recorded.
-   Collector assignments are traceable.
-   Handover records identify the receiving partner where known.
-   Workflow completion time and handover completeness can be evaluated.

------------------------------------------------------------------------

## 15. Requirements Traceability Matrix

This matrix links the SRS requirement groups to the PRD functional
requirements.

  -----------------------------------------------------------------------
  PRD requirement                     Corresponding SRS requirements
  ----------------------------------- -----------------------------------
  FR-01 Customer registration and     SRS-FR-001, 002, 006, 007
  login                               

  FR-02 Collector registration and    SRS-FR-002, 003, 004, 006, 007
  authentication                      

  FR-03 Submit e-waste details        SRS-FR-008, 009

  FR-04 Multiple image upload         SRS-FR-010, 011, 012, 013

  FR-05 Predict e-waste category      SRS-FR-016, 017, 020

  FR-06 Classify visible condition    SRS-FR-018, 019, 023

  FR-07 Generate provisional estimate SRS-FR-024 through 031

  FR-08 Display category, condition   SRS-FR-032
  and estimate                        

  FR-09 Review and respond to offer   SRS-FR-033, 034, 035

  FR-10 Create collection request     SRS-FR-036, 037

  FR-11 Manage collector assignments  SRS-FR-038, 039, 040

  FR-12 Record inspection and final   SRS-FR-043, 044, 045
  offer                               

  FR-13 Record customer approval      SRS-FR-046, 047

  FR-14 Maintain collection and       SRS-FR-041, 048, 050, 051
  payment status                      

  FR-15 Maintain transfer and         SRS-FR-054, 055, 057
  handover records                    

  FR-16 Maintain partner records      SRS-FR-052, 053, 056

  FR-17 Administrative management     SRS-FR-058 through 063

  FR-18 Location-based coordination   SRS-FR-037, 042

  FR-19 Review uncertain predictions  SRS-FR-021, 022, 060

  FR-20 Maintain transaction history  SRS-FR-029, 034, 051, 057
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 16. Open Decisions Requiring Team Confirmation

The following details are not fixed by the source documents and must be
decided before the corresponding implementation work:

1.  Final list of e-waste categories included in the first model.
2.  Dataset source, licensing and collection strategy.
3.  Number of images required per item and accepted image formats.
4.  Maximum image file size and image-quality thresholds.
5.  Confidence threshold for manual review.
6.  Exact valuation formula, currency, rates and partner pricing source.
7.  Whether partner users receive direct login access in the initial
    prototype.
8.  Whether payments are only recorded or processed through a payment
    gateway.
9.  Collector assignment policy.
10. Exact collection and handover status transitions.
11. Data retention and account deletion policy.
12. Deployment environment and production hosting choice.

These decisions should be recorded and reflected in the relevant
technical, database and API documents.

------------------------------------------------------------------------

## 17. References

### Project Sources

1.  **Smart E-Waste Recycling and Collection System -- Zeroth
    Review**, K. S. Institute of Technology, BCS586, especially the
    problem statement, proposed system, architecture, methodology,
    AI-based identification and valuation, collection workflow,
    requirements, data and pricing inputs, and evaluation plan.
2.  **BCS586 Synopsis -- Smart E-Waste Recycling and Collection
    System**, Department of Computer Science and Engineering, K. S.
    Institute of Technology.

### Related Project Documentation

-   Product Requirements Document (PRD), Smart E-Waste Recycling and
    Collection System, Version 1.0.

------------------------------------------------------------------------

## 18. Document Status

**Document:** Software Requirements Specification (SRS)\
**Project:** Smart E-Waste Recycling and Collection System\
**Version:** 1.0\
**Status:** Initial Draft -- Subject to Team and Guide Review

**Next Document:** Technical Requirements Document (TRD)
