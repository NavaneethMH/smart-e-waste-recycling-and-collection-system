# Smart E-Waste Recycling and Collection System

## Document 11 -- Test Plan and Test Cases

**Project:** Smart E-Waste Recycling and Collection System\
**Document ID:** TEST-11\
**Version:** 1.0\
**Status:** Proposed test plan\
**Frontend:** React.js\
**Backend:** FastAPI\
**Database:** PostgreSQL\
**AI/ML:** PyTorch and OpenCV

------------------------------------------------------------------------

## 1. Purpose

This document defines the proposed testing approach for the Smart
E-Waste Recycling and Collection System. It identifies the test scope,
test levels, test environment, test data, test cases, acceptance
criteria, and evaluation measures required to verify the prototype.

The tests cover the principal project workflows: multi-angle image
submission, AI-based category and visible-condition assessment,
provisional valuation, customer interest, collection scheduling,
physical inspection, final-offer approval, collector coordination, and
digital handover to authorized recycling or refurbishment partners.

The test cases are proposed for the selected implementation. They do not
represent completed test execution or measured results.

## 2. Testing objectives

1.  Verify that users can register and access the system according to
    their roles.
2.  Verify that customers can submit e-waste item details and
    multi-angle images.
3.  Verify image validation and AI assessment behaviour.
4.  Verify that uncertain AI predictions can be flagged for human
    review.
5.  Verify that provisional valuation uses configured rules and
    available inputs.
6.  Verify that customers can review estimates and express interest.
7.  Verify collection request creation and status tracking.
8.  Verify that physical inspection is recorded before a final offer is
    finalized.
9.  Verify that purchase completion requires customer approval of the
    final offer.
10. Verify collector collection and handover records.
11. Verify partner receipt records where the partner workflow is
    implemented.
12. Verify access control, data integrity, usability, and response time.

## 3. Scope of testing

### 3.1 In scope

-   Registration, login, and role-based access.
-   User and collector profile operations.
-   Item creation and item-detail validation.
-   Multi-angle image upload and image-quality validation.
-   AI category and visible-condition assessment.
-   Confidence and manual-review handling.
-   Provisional valuation generation and display.
-   Customer interest and collection request workflow.
-   Collector assignment and collection status updates.
-   Physical inspection and final-offer workflow.
-   Customer final-offer acceptance or rejection.
-   Purchase and payment-record handling.
-   Digital handover and receiving-partner confirmation.
-   Collector incentive record display, if implemented.
-   API validation, database integrity, and error handling.
-   Responsive UI and usability.
-   Performance checks on the available development hardware.

### 3.2 Out of scope unless separately implemented

-   Payment-gateway certification or live financial settlement.
-   Automated route optimization.
-   Live GPS tracking.
-   Production-scale load testing.
-   External partner-system integration.
-   Formal certification or regulatory compliance testing.
-   Claims about environmental impact that are not measured by the
    prototype.

## 4. Test levels

  -----------------------------------------------------------------------
  Test level              Purpose                 Example
  ----------------------- ----------------------- -----------------------
  Unit testing            Test individual         Image validation,
                          functions or modules    valuation-rule
                                                  calculation

  Integration testing     Test communication      React frontend to
                          between components      FastAPI, API to
                                                  PostgreSQL, API to AI
                                                  inference

  System testing          Test the complete       Customer submission
                          application workflow    through collection and
                                                  handover

  AI/ML testing           Evaluate model          Category classification
                          predictions on held-out metrics
                          data                    

  Usability testing       Evaluate whether users  Upload item images and
                          can complete tasks      review estimate
                          clearly                 

  Security testing        Check authentication,   Prevent one customer
                          authorization, and data from viewing another
                          access                  customer's item

  Performance testing     Measure response and    Image upload and model
                          processing time         inference response time

  Regression testing      Verify that changes do  Re-test item submission
                          not break existing      after API changes
                          functions               
  -----------------------------------------------------------------------

## 5. Test environment

### 5.1 Proposed software environment

  -----------------------------------------------------------------------
  Component                           Selected implementation
  ----------------------------------- -----------------------------------
  Operating system                    Windows or Linux

  Frontend                            React.js

  Backend                             Python FastAPI

  Database                            PostgreSQL

  AI/ML framework                     PyTorch

  Image processing                    OpenCV

  Browser                             Current supported desktop and
                                      mobile browsers

  Map service                         OpenStreetMap with Leaflet, if map
                                      interface is implemented
  -----------------------------------------------------------------------

The source synopsis mentions Python 3.x, Flask or FastAPI, MySQL,
OpenCV, TensorFlow/PyTorch, and Google Maps API or OpenStreetMap.
React.js, PostgreSQL, and Leaflet are the team's selected implementation
choices.

### 5.2 Hardware environment

The source review specifies:

-   Intel Core i5 processor or equivalent.
-   8 GB RAM.
-   256 GB SSD.
-   Internet connection.
-   Smartphone or digital camera for item images.

Record the actual hardware used for model and response-time testing. The
initial prototype should support CPU-capable inference where practical.

### 5.3 Test environment controls

-   Use a separate test database or clearly isolated test records.
-   Do not use real customer personal data unless explicitly authorized.
-   Keep test credentials separate from production credentials.
-   Record the application version and model version for each test run.
-   Record browser, operating system, hardware, and network conditions
    for performance tests.
-   Ensure the test dataset is separate from training data.

## 6. Test data requirements

### 6.1 Functional test data

Prepare controlled records for:

-   Customer accounts.
-   Collector accounts.
-   Authorized partner records, if implemented.
-   E-waste item submissions.
-   Valid and invalid image files.
-   Provisional valuation rules.
-   Collection requests.
-   Physical inspection records.
-   Final offers and customer decisions.
-   Payment records.
-   Handover records.

### 6.2 AI/ML test data

Use labelled e-waste images for the selected categories, including
different angles and visible conditions. Maintain separate training and
test images.

The source documents do not specify a fixed dataset. The team must
select, document, and check the dataset before model training and
evaluation.

### 6.3 Visible-condition test labels

For tests using the team's selected condition rubric:

  -----------------------------------------------------------------------
  Label                               Test interpretation
  ----------------------------------- -----------------------------------
  Good                                Little or no visible external
                                      damage

  Mild                                Minor scratches, dents, cracks, or
                                      visible wear

  Damaged                             Major visible damage, broken
                                      components, or severe deformation
  -----------------------------------------------------------------------

These labels describe visible physical condition only. They must not be
used as evidence that the device works or has no internal damage.

## 7. Test case format

Each test case contains:

-   Test case ID.
-   Module.
-   Test scenario.
-   Preconditions.
-   Test steps.
-   Expected result.
-   Execution status.

Use the following execution status values:

-   **Not Run:** Test has not been executed.
-   **Pass:** Actual result matches expected result.
-   **Fail:** Actual result does not match expected result.
-   **Blocked:** Test cannot be executed due to a dependency or
    environment issue.
-   **Not Applicable:** Feature is not part of the implemented
    prototype.

Do not mark a test as Pass until it has been executed and evidence has
been recorded.

## 8. Functional test cases

### 8.1 Authentication and user management

  --------------------------------------------------------------------------------------------
  ID            Test scenario       Preconditions   Test steps     Expected result Status
  ------------- ------------------- --------------- -------------- --------------- -----------
  TC-AUTH-001   Register with valid Registration    Submit valid   Customer        Not Run
                customer details    page available  name, email,   account is      
                                                    phone and      created and     
                                                    password       confirmation is 
                                                                   displayed       

  TC-AUTH-002   Register with an    Account already Submit         Duplicate       Not Run
                existing email      exists          registration   registration is 
                                                    using the same rejected with a 
                                                    email          clear message   

  TC-AUTH-003   Register with       Registration    Enter invalid  Field           Not Run
                invalid email       page available  email format   validation      
                                                    and submit     prevents        
                                                                   invalid         
                                                                   registration    

  TC-AUTH-004   Login with valid    Registered      Submit correct User is         Not Run
                credentials         active user     email and      authenticated   
                                                    password       and redirected  
                                                                   to the          
                                                                   appropriate     
                                                                   dashboard       

  TC-AUTH-005   Login with          Registered user Submit         Login is        Not Run
                incorrect password  exists          incorrect      rejected        
                                                    password       without         
                                                                   exposing        
                                                                   sensitive       
                                                                   information     

  TC-AUTH-006   Access protected    User is logged  Open a         Access is       Not Run
                page without login  out             protected      denied or user  
                                                    route          is redirected   
                                                                   to login        

  TC-AUTH-007   Attempt privileged  Public          Submit a       Privileged role Not Run
                role                registration    registration   assignment is   
                self-registration   enabled         request        rejected        
                                                    claiming admin                 
                                                    role                           

  TC-AUTH-008   Update own profile  Authenticated   Update         Only permitted  Not Run
                                    user            permitted      fields are      
                                                    profile fields updated         
  --------------------------------------------------------------------------------------------

### 8.2 Item submission and image upload

  -------------------------------------------------------------------------------------------
  ID            Test scenario Preconditions   Test steps            Expected      Status
                                                                    result        
  ------------- ------------- --------------- --------------------- ------------- -----------
  TC-ITEM-001   Submit item   Customer logged Enter valid item      Item record   Not Run
                with valid    in              details and submit    is created    
                details                                             and linked to 
                                                                    the customer  

  TC-ITEM-002   Submit item   Customer logged Leave a required      Validation    Not Run
                with missing  in              field empty and       identifies    
                required                      submit                the missing   
                field                                               field         

  TC-ITEM-003   Submit item   Customer logged Leave optional        Submission is Not Run
                with optional in              model/specification   accepted if   
                model unknown                 blank and submit      all required  
                                                                    fields are    
                                                                    valid         

  TC-IMG-001    Upload        Item exists and Upload a valid        Image is      Not Run
                supported     belongs to      supported image       stored and    
                image         customer                              linked to the 
                                                                    item          

  TC-IMG-002    Upload        Item exists     Upload a non-image    Upload is     Not Run
                unsupported                   file                  rejected with 
                file                                                a clear error 

  TC-IMG-003    Upload        Item exists     Upload an unreadable  Image is      Not Run
                corrupt image                 image file            rejected and  
                                                                    no valid      
                                                                    image record  
                                                                    is created    

  TC-IMG-004    Upload image  Item exists     Upload an oversized   Upload is     Not Run
                exceeding                     image                 rejected      
                configured                                          according to  
                size                                                configured    
                                                                    size limit    

  TC-IMG-005    Upload        Item exists     Upload front, back,   All accepted  Not Run
                multiple                      side and close-up     images are    
                views                         views                 linked to the 
                                                                    same item     

  TC-IMG-006    Upload image  Customer A and  Customer A attempts   Access is     Not Run
                to another    Customer B      to upload to Customer denied        
                user's item   exist           B's item                            

  TC-IMG-007    Review and    Item has        Remove an image while Image is      Not Run
                remove image  uploaded images removal is permitted  removed or    
                before                                              marked        
                assessment                                          unavailable   
                                                                    according to  
                                                                    workflow      
                                                                    rules         
  -------------------------------------------------------------------------------------------

### 8.3 AI assessment and valuation

  ----------------------------------------------------------------------------------------------
  ID           Test scenario    Preconditions   Test steps   Expected result         Status
  ------------ ---------------- --------------- ------------ ----------------------- -----------
  TC-AI-001    Assess valid     Item has        Request      Assessment returns      Not Run
               multi-angle      sufficient      assessment   supported category and  
               images           valid images                 implemented condition   
                                and model is                 output                  
                                available                                            

  TC-AI-002    Assess           Item has        Request      System requests better  Not Run
               low-quality      blurred or      assessment   images or flags the     
               images           unsuitable                   assessment for review   
                                images                                               

  TC-AI-003    Handle           Model returns   Request      Result is flagged for   Not Run
               low-confidence   confidence      assessment   human review            
               prediction       below                                                
                                configured                                           
                                threshold                                            

  TC-AI-004    Handle           Image does not  Request      System returns an       Not Run
               unsupported      match           assessment   uncertain/unsupported   
               category         configured                   result rather than      
                                categories                   inventing a category    

  TC-AI-005    Handle model     Model           Request      Assessment is marked    Not Run
               service failure  unavailable     assessment   failed or pending       
                                                             retry; application      
                                                             remains usable          

  TC-AI-006    Verify model     Model inference Inspect      Model version and       Not Run
               version          succeeds        assessment   assessment metadata are 
               recording                        record       stored                  

  TC-VAL-001   Generate         Assessment and  Request      Estimate is generated   Not Run
               provisional      applicable      valuation    using configured rules  
               estimate with    pricing rule                 and available inputs    
               valid inputs     exist                                                

  TC-VAL-002   Generate         Required        Request      System reports that     Not Run
               valuation        valuation       valuation    estimate cannot be      
               without required information                  generated or requests   
               inputs           missing                      missing data            

  TC-VAL-003   Display          Valuation       Open         Estimate is clearly     Not Run
               provisional      exists          customer     identified as           
               estimate notice                  estimate     provisional             
                                                page                                 

  TC-VAL-004   Preserve         Item has        Generate a   Previous valuation      Not Run
               valuation        previous        new estimate remains available in    
               history          estimate                     history                 

  TC-VAL-005   Verify valuation Valuation       Inspect      Rule/version and        Not Run
               rule basis       generated       valuation    relevant basis are      
                                                record       recorded                
  ----------------------------------------------------------------------------------------------

### 8.4 Customer interest and collection workflow

  -----------------------------------------------------------------------------------
  ID           Test         Preconditions   Test steps   Expected result  Status
               scenario                                                   
  ------------ ------------ --------------- ------------ ---------------- -----------
  TC-COL-001   Customer     Provisional     Submit       Customer         Not Run
               expresses    valuation is    interest     decision is      
               interest     available       decision     recorded against 
                                                         the              
                                                         item/valuation   

  TC-COL-002   Customer     Provisional     Submit       Decline is       Not Run
               declines     valuation is    decline      recorded and     
               estimate     available       decision     workflow follows 
                                                         the configured   
                                                         rule             

  TC-COL-003   Create       Customer has    Submit valid Collection       Not Run
               collection   expressed       pickup       request is       
               request      interest        details      created          
               after                                                      
               interest                                                   

  TC-COL-004   Create       Customer has    Submit       Request is       Not Run
               request      expressed       incomplete   rejected with    
               without      interest        pickup       field-level      
               required                     details      validation       
               address                                                    

  TC-COL-005   View own     Customer has a  Open         Customer sees    Not Run
               collection   request         collection   their own        
               request                      list         request and      
                                                         status           

  TC-COL-006   View another Two customers   Attempt      Access is denied Not Run
               customer's   exist           cross-user                    
               collection                   request                       
               request                      access                        

  TC-COL-007   Assign       Request exists  Authorized   Assignment is    Not Run
               collector    and eligible    admin        recorded and     
                            collector       assigns      visible to       
                            exists          collector    permitted users  

  TC-COL-008   Collector    Collector       Submit a     Status is        Not Run
               updates      assigned to     valid status updated and      
               permitted    request         transition   timestamped      
               status                                                     

  TC-COL-009   Unassigned   Collector not   Attempt      Access is denied Not Run
               collector    assigned or     status                        
               updates      permitted       update                        
               request                                                    

  TC-COL-010   Submit       Request is in a Attempt      Backend rejects  Not Run
               invalid      state that      invalid      the transition   
               status       disallows the   transition   without          
               transition   action                       corrupting the   
                                                         record           
  -----------------------------------------------------------------------------------

### 8.5 Inspection and final offer

  -----------------------------------------------------------------------------------
  ID             Test scenario  Preconditions   Test steps   Expected     Status
                                                             result       
  -------------- -------------- --------------- ------------ ------------ -----------
  TC-INSP-001    Record         Item has        Submit       Inspection   Not Run
                 physical       reached         inspection   record is    
                 inspection     inspection      details      created and  
                                stage                        linked to    
                                                             item         

  TC-INSP-002    Create final   Completed       Authorized   Final offer  Not Run
                 offer after    inspection      operator     is recorded  
                 inspection     exists          creates      and linked   
                                                final offer  to           
                                                             inspection   

  TC-INSP-003    Attempt final  No completed    Attempt to   Operation is Not Run
                 offer without  inspection      create final rejected     
                 inspection     exists          offer                     

  TC-OFFER-001   Customer       Final offer     Customer     Acceptance   Not Run
                 accepts final  awaits decision submits      and          
                 offer                          accept       timestamp    
                                                decision     are recorded 

  TC-OFFER-002   Customer       Final offer     Customer     Rejection    Not Run
                 rejects final  awaits decision submits      and          
                 offer                          reject       timestamp    
                                                decision     are recorded 

  TC-OFFER-003   Unauthorized   Offer belongs   Attempt      Access is    Not Run
                 user accepts   to another      acceptance   denied       
                 offer          customer                                  

  TC-OFFER-004   Complete       Final offer not Attempt      Operation is Not Run
                 purchase       accepted        purchase     rejected     
                 without                        completion                
                 customer                                                 
                 approval                                                 

  TC-OFFER-005   Complete       Inspection      Complete     Purchase can Not Run
                 purchase after completed and   purchase     proceed      
                 inspection and customer        through      according to 
                 approval       accepted offer  authorized   configured   
                                                workflow     rules        
  -----------------------------------------------------------------------------------

### 8.6 Payment and handover

  -------------------------------------------------------------------------------------------
  ID            Test scenario  Preconditions   Test steps           Expected      Status
                                                                    result        
  ------------- -------------- --------------- -------------------- ------------- -----------
  TC-PAY-001    Record payment Valid purchase  Submit permitted     Payment       Not Run
                information    record exists   payment record       record is     
                                                                    linked to     
                                                                    purchase      

  TC-PAY-002    Reject         Payment gateway Submit client-only   Backend does  Not Run
                unverified     workflow, if    success claim        not treat the 
                client payment implemented                          claim as      
                success                                             verified      
                                                                    payment       

  TC-HAND-001   Create         Item is         Authorized           Handover      Not Run
                handover       eligible for    collector/operator   record is     
                record         transfer        creates handover     created and   
                                                                    linked to     
                                                                    item and      
                                                                    partner       

  TC-HAND-002   Confirm        Handover exists Partner confirms     Receipt       Not Run
                partner        and authorized  receipt              status and    
                receipt        partner is                           timestamp are 
                               authenticated                        recorded      

  TC-HAND-003   Unauthorized   Handover        Attempt receipt      Access is     Not Run
                partner        belongs to      confirmation         denied        
                confirms       another partner                                    
                receipt                                                           

  TC-HAND-004   View handover  User has        Open handover        Permitted     Not Run
                history        permission to   history              transfer      
                               view item                            records are   
                                                                    displayed     

  TC-HAND-005   Verify         Handover        Inspect handover     Item,         Not Run
                traceability   completed       record               transfer,     
                fields                                              receiving     
                                                                    partner and   
                                                                    relevant      
                                                                    timestamps    
                                                                    are recorded  

  TC-INC-001    Collector      Collector has   Open incentive       Only the      Not Run
                views own      incentive       history              collector's   
                incentives     records                              permitted     
                                                                    incentive     
                                                                    records are   
                                                                    displayed     
  -------------------------------------------------------------------------------------------

## 9. AI/ML evaluation test plan

AI model testing must use a held-out test set that was not used to fit
the model or select its configuration.

### 9.1 Classification evaluation

Measure:

-   **Accuracy:** Correct item-category predictions.
-   **Precision:** Reliability of predicted categories.
-   **Recall:** Coverage of items in each category.
-   **F1-score:** Balance between precision and recall.

Report per-class metrics where appropriate and include the test-set size
and class distribution.

### 9.2 Confusion analysis

Prepare a confusion matrix to identify categories that the model
frequently confuses. Review misclassified examples to identify possible
causes such as poor image quality, similar appearance, inconsistent
labels, or underrepresented categories.

### 9.3 Visible-condition evaluation

If visible-condition classification is implemented, evaluate it
separately against the team's labelled condition rubric. Do not combine
condition performance with category accuracy without clearly explaining
the calculation.

### 9.4 Multi-angle evaluation

Check whether multiple views are associated with the same physical item
and whether the implemented aggregation method behaves consistently.
Keep views of the same physical item within the same data split to avoid
data leakage.

### 9.5 Human-review evaluation

Verify that uncertain predictions can be flagged and that the review
workflow does not present uncertain results as confirmed.

No accuracy threshold is prescribed by the source documents. The team
should set a target only after reviewing the dataset, model behaviour,
and project constraints.

## 10. Valuation and workflow evaluation

### 10.1 Valuation error

Compare the provisional estimate with the final offer recorded after
physical inspection.

The team must define the calculation method and report:

-   Number of items evaluated.
-   Currency and units.
-   Provisional estimate values.
-   Final inspected offer values.
-   Error calculation method.
-   Excluded or incomplete records.

Do not report valuation accuracy without actual inspection and
final-offer records.

### 10.2 Workflow completion time

Measure the time required for defined tasks, including:

-   Customer item submission.
-   Image upload and assessment.
-   Customer estimate review.
-   Collection request creation.
-   Collection and inspection recording.
-   Handover completion.

State the start and end events used for each measurement.

### 10.3 Traceability completeness

Verify whether the system records the item, collection status, agreed
value, receiving partner, and transfer/handover details needed by the
implemented workflow.

## 11. Non-functional test cases

  ---------------------------------------------------------------------------
  ID             Area            Test scenario  Expected       Status
                                                result         
  -------------- --------------- -------------- -------------- --------------
  TC-NFR-001     Performance     Measure item   Response time  Not Run
                                 submission     is recorded    
                                 response time  under          
                                                documented     
                                                test           
                                                conditions     

  TC-NFR-002     Performance     Measure image  Upload time is Not Run
                                 upload time    recorded for   
                                                documented     
                                                file sizes and 
                                                network        
                                                conditions     

  TC-NFR-003     Performance     Measure AI     Inference time Not Run
                                 inference time and hardware   
                                 on CPU         details are    
                                                recorded       

  TC-NFR-004     Reliability     Temporarily    Application    Not Run
                                 make AI        handles        
                                 service        failure        
                                 unavailable    without        
                                                corrupting     
                                                item records   

  TC-NFR-005     Security        Attempt        Protected      Not Run
                                 unauthorized   endpoint       
                                 API access     rejects the    
                                                request        

  TC-NFR-006     Security        Attempt        User cannot    Not Run
                                 cross-user     access another 
                                 data access    user's private 
                                                records        

  TC-NFR-007     Security        Submit invalid Upload         Not Run
                                 upload content validation     
                                                rejects        
                                                unsupported or 
                                                unsafe content 

  TC-NFR-008     Data integrity  Interrupt a    Database       Not Run
                                 multi-record   remains        
                                 operation      consistent;    
                                                partial        
                                                invalid state  
                                                is not         
                                                committed      

  TC-NFR-009     Usability       Complete       User can       Not Run
                                 customer       complete the   
                                 submission on  task without   
                                 mobile         layout         
                                                overflow       

  TC-NFR-010     Usability       Complete       Collector can  Not Run
                                 collector      identify and   
                                 status update  execute        
                                                permitted      
                                                action         

  TC-NFR-011     Compatibility   Open           Core workflows Not Run
                                 application in render and     
                                 supported      operate        
                                 browsers       correctly      

  TC-NFR-012     Accessibility   Navigate key   Essential      Not Run
                                 forms using    controls are   
                                 keyboard       reachable and  
                                                usable         

  TC-NFR-013     Recovery        Retry after a  User receives  Not Run
                                 recoverable    clear feedback 
                                 network        and duplicate  
                                 failure        records are    
                                                avoided        

  TC-NFR-014     Auditability    Review offer   Important      Not Run
                                 and handover   actions have   
                                 changes        actor and      
                                                timestamp      
                                                records        
  ---------------------------------------------------------------------------

## 12. API integration tests

Test the FastAPI endpoints defined in the Backend API Specification.

At minimum, verify:

-   Correct HTTP status codes.
-   Valid request and response schemas.
-   Authentication and authorization.
-   Record ownership checks.
-   Pagination behaviour for list endpoints.
-   Invalid field and enum handling.
-   Duplicate request handling.
-   Database transaction behaviour.
-   Error responses that do not expose internal details.
-   Correct links between items, images, assessments, valuations,
    collection requests, inspections, purchases, payments, and
    handovers.

## 13. Security test checklist

-   Verify that passwords are not stored in plaintext.
-   Verify that protected endpoints require valid authentication.
-   Verify role-based authorization on the backend.
-   Verify ownership checks for customer records.
-   Verify collector assignment checks for collection updates.
-   Verify partner authorization for receipt confirmation.
-   Verify upload file type and size restrictions.
-   Verify that secrets and tokens are not exposed in API responses or
    logs.
-   Verify that user input is validated and database operations are
    parameterized.
-   Verify that sensitive customer information is not exposed to
    unrelated users.
-   Verify that final-offer acceptance and purchase completion cannot be
    forged by frontend-only changes.

## 14. Defect management

Each defect should record:

  Field                Description
  -------------------- ------------------------------------------
  Defect ID            Unique issue identifier
  Title                Short description
  Module               Affected module
  Severity             Critical, High, Medium, or Low
  Priority             Fix order
  Steps to reproduce   Exact sequence
  Expected result      Correct behaviour
  Actual result        Observed behaviour
  Evidence             Screenshot, log, or request/response
  Assigned to          Responsible team member
  Status               Open, In Progress, Fixed, Retest, Closed

A defect should be closed only after the fix has been retested
successfully.

## 15. Entry and exit criteria

### 15.1 Entry criteria

Testing may begin when:

-   The relevant feature is implemented in the test environment.
-   Required dependencies are available.
-   Test accounts and test records are prepared.
-   API and UI builds are identifiable by version.
-   AI model and dataset versions are recorded for AI tests.
-   Test cases and expected results are reviewed.

### 15.2 Exit criteria

A test cycle may be considered complete when:

-   All planned test cases have an execution status.
-   Critical and high-severity defects are resolved or formally
    documented.
-   Core customer and collector workflows have been tested.
-   Purchase completion is blocked without physical inspection and
    customer approval.
-   AI evaluation results are measured and documented where model
    testing is in scope.
-   Valuation error and workflow time are measured where sufficient
    records exist.
-   Remaining defects and limitations are documented.
-   The team has reviewed the test summary.

The project team should define any numerical pass-rate target
separately; the source documents do not prescribe one.

## 16. Test execution summary template

Complete this table after execution:

  ---------------------------------------------------------------------------------
  Test group              Total         Pass         Fail      Blocked      Not Run
  ---------------- ------------ ------------ ------------ ------------ ------------
  Authentication   To be filled To be filled To be filled To be filled To be filled

  Item and image   To be filled To be filled To be filled To be filled To be filled
  upload                                                               

  AI assessment    To be filled To be filled To be filled To be filled To be filled

  Valuation        To be filled To be filled To be filled To be filled To be filled

  Collection       To be filled To be filled To be filled To be filled To be filled
  workflow                                                             

  Inspection and   To be filled To be filled To be filled To be filled To be filled
  final offer                                                          

  Payment and      To be filled To be filled To be filled To be filled To be filled
  handover                                                             

  Non-functional   To be filled To be filled To be filled To be filled To be filled
  ---------------------------------------------------------------------------------

## 17. Test evidence to retain

-   Test execution records.
-   Screenshots of key UI workflows.
-   API request and response samples with secrets removed.
-   Relevant application logs.
-   Database verification evidence.
-   Dataset and model version details.
-   AI classification metrics and confusion matrix.
-   Valuation comparison records.
-   Workflow time measurements.
-   Defect reports and retest results.

Do not include passwords, JWT secrets, private customer addresses, or
other sensitive information in shared test evidence.

## 18. Risks and limitations

-   The selected dataset may not represent all real-world e-waste
    images.
-   Class imbalance may affect category-level results.
-   Poor lighting, blur, background variation, and camera differences
    may affect predictions.
-   Images cannot reliably confirm internal damage or device
    functionality.
-   Pricing references may be incomplete or unvalidated.
-   Valuation error cannot be measured without final inspected offers.
-   Partner and payment tests depend on the corresponding integrations
    being implemented.
-   Performance results depend on the test hardware, image sizes, and
    network conditions.

These limitations must be stated when presenting test results.

------------------------------------------------------------------------

## 19. Source alignment and implementation status

The source review requires evaluation of image-classification
performance, valuation error, usability, and completeness of collection
and handover records. It identifies classification accuracy, precision,
recall, F1-score, valuation error, and workflow completion time as
evaluation measures. It also requires labelled images, separate training
and test images, image-quality checks, and human review for uncertain
predictions.

The source operational rule requires physical inspection and customer
approval before final purchase confirmation. The test cases in this
document include checks for that rule.

The detailed test IDs, expected results, security checks, API checks,
and execution templates are proposed quality-assurance procedures. They
are not pre-existing test results. All statuses remain **Not Run** until
the team executes the tests and records evidence.

------------------------------------------------------------------------

**End of Document 11 -- Test Plan and Test Cases**
