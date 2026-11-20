# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Smart E-Waste Recycling and Collection System

**Project Type:** AI-Powered Web Application\
**Academic Context:** BCS586 -- Mini Project\
**Institution:** K. S. Institute of Technology\
**Department:** Computer Science and Engineering\
**Batch:** 2027_CSE_23\
**Version:** 1.0\
**Status:** Initial Draft

------------------------------------------------------------------------

## 1. Product Overview

### 1.1 Product Description

The Smart E-Waste Recycling and Collection System is an AI-powered web
application designed to simplify electronic waste collection, valuation
and responsible disposal.

The platform connects customers, informal e-waste collectors and
authorized recycling or refurbishment partners.

Customers can upload multiple images of discarded electronic devices. A
computer vision model identifies the device category and assesses its
visible physical condition. Based on the predicted category, visible
condition and configured valuation rules, the system generates a
provisional purchase estimate.

Customers can review the estimated offer and request collection. The
item undergoes physical inspection before the final offer is confirmed.
Registered collectors can manage collection requests, record collected
materials and transfer items to authorized partners.

The system maintains digital records of collection, payment status and
material handovers to improve traceability.

### 1.2 Product Vision

To establish a transparent and accessible digital platform that
simplifies e-waste selling, improves collection coordination and
connects discarded electronic devices with appropriate recycling and
refurbishment channels.

### 1.3 Problem Statement

Electronic waste management faces three major challenges:

1.  **Unclear Pricing:** Customers often struggle to determine the fair
    value of discarded electronic devices.
2.  **Fragmented Collection:** Customers and informal collectors may
    lack coordinated access to authorized recycling facilities.
3.  **Limited Traceability:** Transfers, collections and incentives can
    be difficult to verify without organized digital records.

The system addresses these challenges through image-based
identification, provisional valuation, collection coordination and
digital handover records.

------------------------------------------------------------------------

## 2. Product Objectives

The primary objectives are:

-   Identify common e-waste categories from customer-uploaded images.
-   Assess the visible physical condition of electronic devices.
-   Generate provisional purchase estimates using transparent valuation
    rules.
-   Allow customers to submit items and request collection.
-   Enable collectors to manage collection requests and record collected
    materials.
-   Facilitate physical inspection and final offer confirmation.
-   Connect collected materials with authorized recycling or
    refurbishment partners.
-   Maintain digital collection and handover records.
-   Improve transparency throughout the e-waste collection process.

------------------------------------------------------------------------

## 3. Target Users and Stakeholders

### 3.1 Customers

Individuals or households who want to sell or responsibly dispose of
discarded electronic devices.

**Requirements:** - Register and log in. - Submit electronic waste
details. - Upload multiple images. - View predicted item category and
visible condition. - Receive provisional purchase estimates. - Review
offers and request collection. - Track collection status. - View final
offer and payment status.

### 3.2 Informal E-Waste Collectors

Individuals who collect electronic waste and participate in the
collection network.

**Requirements:** - Register and maintain a collector profile. - View
assigned or available collection requests. - Accept and manage
collection assignments. - Update collection status. - Record collected
items and quantities. - Maintain transfer and handover records. - View
applicable incentive information.

### 3.3 Administrators

Platform operators responsible for managing the application and its
operational records.

**Requirements:** - Manage users and collector accounts. - Manage
e-waste categories. - Configure valuation rules. - Review uncertain AI
predictions. - Monitor collection requests. - Verify handover records. -
Manage authorized recycling and refurbishment partners. - Monitor system
activity.

### 3.4 Authorized Recycling and Refurbishment Partners

Organizations that receive collected electronic waste for appropriate
downstream processing.

**Requirements:** - Maintain partner information. - Receive transferred
material records. - Confirm receipt of collected items. - Maintain
incoming handover records.

------------------------------------------------------------------------

## 4. Product Scope

### 4.1 In-Scope Features

**A. User Management** - Customer registration and login. - Collector
registration and login. - Role-based access. - User profile management.

**B. E-Waste Submission** - Item category and description. - Device
model and specifications where available. - Multiple image uploads. -
Image quality validation. - Collection request submission.

**C. AI-Based Identification** - Image preprocessing. - E-waste category
prediction. - Visible-condition classification. - Prediction confidence
handling. - Manual review for uncertain predictions.

**D. Condition Classification**

The initial prototype will use three visible-condition classes:

  -----------------------------------------------------------------------
  Class                   Label                   Description
  ----------------------- ----------------------- -----------------------
  1                       Good                    Little or no visible
                                                  external damage

  2                       Mild                    Minor scratches, dents,
                                                  cracks or visible wear

  3                       Damaged                 Major visible damage,
                                                  broken components or
                                                  severe deformation
  -----------------------------------------------------------------------

These labels represent visible physical condition only. They do not
establish whether a device is internally functional.

**E. Provisional Valuation** - Category-based valuation. -
Condition-based adjustments. - Configurable pricing rules. - Use of
available market or partner pricing data. - Provisional offer
generation. - Transparent display of estimated value.

**F. Purchase and Collection** - Customer offer review. - Customer
confirmation of interest. - Collection request creation. - Collector
assignment and coordination. - Physical inspection. - Final offer
generation. - Customer approval. - Collection completion and
payment-status recording.

**G. Collector Management** - Collector profiles. - Collection request
management. - Collection status updates. - Item records. - Handover
records. - Incentive tracking.

**H. Recycling and Traceability** - Authorized partner records. -
Transfer tracking. - Digital handover confirmation. - Payment and
incentive status. - Recycling or refurbishment destination records.

**I. Location-Based Coordination** - Pickup location capture. -
Map-based location display. - Support for collection planning. - Display
of relevant partner locations where available.

### 4.2 Out-of-Scope Features

The following are not mandatory for the initial prototype:

-   Blockchain-based transaction management.
-   Automated internal hardware functionality testing.
-   AI-powered chatbot.
-   Fully automated route optimization.
-   Dedicated Android or iOS application.
-   Guaranteed real-time market pricing.
-   Automatic confirmation of final purchase value without inspection.
-   Automatic device repair or refurbishment.

These may be considered as future enhancements.

------------------------------------------------------------------------

## 5. Functional Requirements

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-01                   The system shall allow  High
                          customers to register   
                          and log in.             

  FR-02                   The system shall        High
                          support collector       
                          registration and        
                          authentication.         

  FR-03                   The system shall allow  High
                          customers to submit     
                          e-waste details.        

  FR-04                   The system shall accept High
                          multiple images of an   
                          electronic item.        

  FR-05                   The system shall        High
                          predict the e-waste     
                          category.               

  FR-06                   The system shall        High
                          classify visible        
                          condition as Good, Mild 
                          or Damaged.             

  FR-07                   The system shall        High
                          generate a provisional  
                          purchase estimate.      

  FR-08                   The system shall        High
                          display the predicted   
                          category, condition and 
                          estimated value.        

  FR-09                   The system shall allow  High
                          customers to review and 
                          respond to offers.      

  FR-10                   The system shall        High
                          support collection      
                          request creation.       

  FR-11                   The system shall allow  High
                          collectors to manage    
                          collection assignments. 

  FR-12                   The system shall        High
                          support physical        
                          inspection and final    
                          offer recording.        

  FR-13                   The system shall record High
                          customer approval of    
                          the final offer.        

  FR-14                   The system shall        High
                          maintain collection and 
                          payment status.         

  FR-15                   The system shall        High
                          maintain item transfer  
                          and handover records.   

  FR-16                   The system shall        High
                          support authorized      
                          partner records.        

  FR-17                   The system shall        Medium
                          provide administrative  
                          management features.    

  FR-18                   The system shall        Medium
                          support location-based  
                          collection              
                          coordination.           

  FR-19                   The system shall flag   Medium
                          uncertain predictions   
                          for manual review.      

  FR-20                   The system shall        Medium
                          maintain relevant       
                          transaction history.    
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 6. Non-Functional Requirements

### 6.1 Performance

-   The application should provide responsive user interactions.
-   Image processing should complete within a practical time for the
    available hardware.
-   The system should handle multiple user requests without compromising
    data consistency.

### 6.2 Security

-   Passwords must be securely hashed.
-   Authentication must use secure token-based mechanisms.
-   Role-based access must restrict unauthorized operations.
-   Uploaded images and user information must be protected.
-   API inputs must be validated.

### 6.3 Usability

-   The interface should be simple and intuitive.
-   The application should support desktop and mobile browsers.
-   Item submission should require minimal user effort.
-   Provisional and final offers must be clearly distinguished.

### 6.4 Reliability

-   The system must preserve submitted item and collection records.
-   Failed image predictions must not prevent manual review.
-   Collection and handover status changes must be recorded
    consistently.

### 6.5 Maintainability

-   The frontend, backend, database and AI inference components should
    be modular.
-   APIs should provide clear interfaces between application components.
-   Valuation rules should be configurable without retraining the image
    model.

### 6.6 Scalability

-   The application architecture should support additional device
    categories.
-   New collectors and recycling partners should be addable.
-   The AI model should be replaceable or upgradeable independently of
    the main application.

------------------------------------------------------------------------

## 7. AI/ML Requirements

### 7.1 Model Responsibilities

The computer vision component shall perform:

1.  E-waste category identification.
2.  Visible-condition classification.

### 7.2 Initial Condition Labels

-   Good
-   Mild
-   Damaged

### 7.3 Image Input Requirements

-   Multiple views of the same device.
-   Whole-device photographs.
-   Close-up photographs showing visible damage.
-   Acceptable image quality and clarity.
-   Consistent image labels.

### 7.4 Model Development

The initial implementation will use PyTorch and OpenCV.

A pretrained image classification architecture such as ResNet18 or
MobileNet may be used as the starting point.

The dataset shall be divided into training, validation and testing
subsets. Images of the same physical device should not leak across these
subsets.

### 7.5 Model Evaluation

The model shall be evaluated using:

-   Accuracy
-   Precision
-   Recall
-   F1-score
-   Confusion matrix

Predictions with insufficient confidence should be flagged for manual
review.

------------------------------------------------------------------------

## 8. Provisional Valuation Requirements

The valuation component shall use:

-   Predicted item category.
-   Predicted visible condition.
-   User-provided device model and specifications, where available.
-   Weight or quantity, where relevant.
-   Configured valuation rules.
-   Available market or partner pricing information.

### Valuation Workflow

1.  Receive predicted category and condition.
2.  Retrieve applicable valuation rules.
3.  Calculate a provisional estimate.
4.  Display the estimate to the customer.
5.  Conduct physical inspection after collection or at the agreed
    inspection stage.
6.  Record the final offer.
7.  Obtain customer approval before confirming the purchase.

**Important:** Image-based condition classification must not be treated
as proof of internal functionality. The final valuation requires
physical inspection and customer approval.

------------------------------------------------------------------------

## 9. Proposed Technology Stack

  Layer                     Technology
  ------------------------- ----------------------
  Frontend                  React.js
  Backend                   Python FastAPI
  Database                  PostgreSQL
  AI/ML                     PyTorch
  Image Processing          OpenCV
  Initial Model             ResNet18 / MobileNet
  Authentication            JWT
  Maps                      OpenStreetMap
  Map Integration           Leaflet
  API Communication         REST API
  Development Environment   Windows / Linux

This stack is the selected implementation proposal for the project.

------------------------------------------------------------------------

## 10. High-Level User Workflow

### Customer Workflow

1.  Register or log in.
2.  Upload electronic waste images.
3.  Enter available device details.
4.  Submit the item.
5.  Receive predicted category and visible condition.
6.  View provisional purchase estimate.
7.  Review and confirm interest.
8.  Request collection.
9.  Complete physical inspection.
10. Review and approve the final offer.
11. Complete purchase and view transaction status.

### Collector Workflow

1.  Register or log in.
2.  Access collection dashboard.
3.  View assigned collection requests.
4.  Accept or manage assignments.
5.  Visit the pickup location.
6.  Inspect and collect the item.
7.  Update collection status.
8.  Record item details and handover.
9.  Transfer the item to the appropriate partner.

### Administrator Workflow

1.  Access administration dashboard.
2.  Manage users and collectors.
3.  Configure categories and valuation rules.
4.  Review uncertain predictions.
5.  Monitor collection activities.
6.  Manage authorized partners.
7.  Verify transfer and handover records.

### Partner Workflow

1.  Access partner records or designated partner interface.
2.  Receive transferred e-waste.
3.  Confirm incoming material.
4.  Record receipt and destination information.

------------------------------------------------------------------------

## 11. Business and Operational Model

The platform follows a **direct-purchase model**.

The system facilitates the purchase of e-waste from customers and its
subsequent transfer to appropriate recycling or refurbishment partners.

The operational flow is:

Customer → Platform Purchase Process → Collection → Physical Inspection
→ Final Offer and Approval → Authorized Partner

The business model will require further validation of: - Purchase
pricing and partner rates. - Collector incentives. - Operational and
transportation costs. - Revenue or service-fee arrangements. - Partner
agreements.

No unverified revenue or profitability figures are assumed in this
document.

------------------------------------------------------------------------

## 12. Success Metrics

The project will be evaluated using the following metrics:

  -----------------------------------------------------------------------
  Metric                              Purpose
  ----------------------------------- -----------------------------------
  Classification Accuracy             Measures correct image predictions

  Precision                           Measures reliability of predicted
                                      classes

  Recall                              Measures coverage of actual classes

  F1-score                            Measures balance between precision
                                      and recall

  Valuation Error                     Measures the difference between
                                      provisional estimates and final
                                      inspected offers

  Workflow Completion Time            Measures the time required for
                                      submission, review and collection
                                      recording

  Handover Completeness               Measures whether transfer records
                                      contain the required information
  -----------------------------------------------------------------------

Actual performance values shall be reported after prototype testing.

------------------------------------------------------------------------

## 13. Assumptions and Constraints

### Assumptions

-   Customers can provide reasonably clear device images.
-   Customers provide accurate device details wherever available.
-   Collectors have access to a smartphone or web browser.
-   Physical inspection can be conducted before final offer
    confirmation.
-   Authorized recycling or refurbishment partners can be identified.

### Constraints

-   Image-based predictions are limited to visible characteristics.
-   Internal device functionality cannot be guaranteed from photographs.
-   Dataset quality and class balance affect model performance.
-   Valuation quality depends on available pricing information and
    configured rules.
-   Map and location functionality depends on available location
    services.

------------------------------------------------------------------------

## 14. Risks and Mitigation

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Poor-quality uploaded images        Image quality validation and
                                      capture guidance

  Incorrect category prediction       Confidence checks and manual review

  Incorrect condition prediction      Consistent dataset labelling and
                                      physical inspection

  Unreliable provisional valuation    Transparent pricing rules and final
                                      inspection

  Imbalanced dataset                  Monitor class distribution and
                                      improve data collection

  Unauthorized access                 Authentication and role-based
                                      authorization

  Missing handover information        Mandatory transfer-record fields

  Unavailable partner information     Maintain verified partner records
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 15. Future Enhancements

Possible future improvements include:

-   Additional e-waste categories.
-   Improved image classification models.
-   More advanced pricing intelligence.
-   Automated collection route optimization.
-   Partner analytics and reporting.
-   Advanced recycling-chain traceability.
-   Dedicated mobile applications.
-   Integration with external recycling and logistics services.

These enhancements are not required for the initial prototype.

------------------------------------------------------------------------

## 16. Acceptance Criteria

The initial product prototype will be considered functionally complete
when:

1.  Customers can register and submit e-waste items.
2.  The application accepts multiple item images.
3.  The AI component predicts an item category.
4.  The AI component predicts one of the three visible-condition labels:
    Good, Mild or Damaged.
5.  The application generates and displays a provisional estimate.
6.  Customers can submit collection requests.
7.  Collectors can manage assigned collection requests.
8.  Physical inspection and final offer information can be recorded.
9.  Customer approval can be recorded.
10. Collection and handover records can be maintained.
11. Authorized partner transfer information can be recorded.
12. The system can be evaluated using the defined project metrics.

------------------------------------------------------------------------

## 17. Document Status

**Document:** Product Requirements Document (PRD)\
**Project:** Smart E-Waste Recycling and Collection System\
**Version:** 1.0\
**Status:** Initial Draft -- Subject to Team and Guide Review

**Next Document:** Software Requirements Specification (SRS)
