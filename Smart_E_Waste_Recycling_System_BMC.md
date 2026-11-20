# Smart E-Waste Recycling and Collection System

## Document 04 -- Business Model Canvas (BMC)

**Project:** Smart E-Waste Recycling and Collection System\
**Course:** BCS586 -- Mini Project\
**Batch:** 2027_CSE_23\
**Institution:** K. S. Institute of Technology\
**Guide:** Mr. Prashanth H S

------------------------------------------------------------------------

## 1. Purpose

This Business Model Canvas (BMC) describes how the proposed Smart
E-Waste Recycling and Collection System creates and delivers value to
customers, informal collectors, and authorized recycling or
refurbishment partners.

The project synopsis describes a **direct-purchase model**: the platform
facilitates the purchase of e-waste from customers and its subsequent
transfer to suitable recycling or refurbishment partners. The canvas
below reflects that model.

> **Important distinction:** The project documents do not establish a
> finalized revenue model, transaction fee, partner contract, or
> commercial pricing arrangement. Any monetization options in this
> document are hypotheses for future validation, not confirmed project
> features or existing agreements.

## 2. Business Model Canvas

  -----------------------------------------------------------------------------------------
  Key Partners    Key Activities       Value           Customer             Customer
                                       Propositions    Relationships        Segments
  --------------- -------------------- --------------- -------------------- ---------------
  Authorized      Receive and process  Provisional     Self-service item    Households and
  recycling       customer e-waste     purchase        submission and offer individuals
  facilities      submissions          estimate based  review through a web selling
                                       on item         interface            discarded
                                       category,                            electronic
                                       visible                              items
                                       condition, and                       
                                       available                            
                                       pricing data                         

  Authorized      Image-based item     Easier access   Collection status    Informal
  refurbishment   identification and   to e-waste      updates and support  e-waste
  facilities      visible-condition    collection and  during inspection    collectors
                  assessment           responsible     and final-offer      
                                       disposal        confirmation         
                                       channels                             

  Informal        Generate provisional Collection      Collector            Authorized
  collectors and  estimates using      requests,       registration and     recyclers and
  collection      configured valuation pickup          collection-request   refurbishment
  partners        rules                coordination,   management           partners
                                       and digital                          receiving
                                       handover                             collected items
                                       records                              

  Potential       Coordinate pickup,   Better          Manual review for    
  market or       physical inspection, visibility of   uncertain image      
  partner         purchase, and        collection      predictions and      
  pricing-data    transfer             status, agreed  cases requiring      
  providers                            value, and      clarification        
                                       receiving                            
                                       partner                              

  Map/location    Maintain item,       A traceable                          
  service         collection,          route from                           
  providers,      payment/incentive,   customer                             
  where used      and handover records submission                           
                                       through                              
                                       collection to                        
                                       an authorized                        
                                       partner                              

                  Record collector     Support for                          
                  incentives and       informal                             
                  transfer status      collectors to                        
                                       participate in                       
                                       a more formal                        
                                       recycling chain                      
  -----------------------------------------------------------------------------------------

  ----------------------------------------------------------------------------------
  Key Resources      Channels                  Cost Structure    Revenue Streams
  ------------------ ------------------------- ----------------- -------------------
  Responsive web     Mobile-friendly web       Software          **Not finalized in
  application and    application accessed      development and   the project
  backend services   through a browser         maintenance       documents.**

  Image dataset,     Customer item-submission  Image collection, Possible future
  trained            and collection-request    labelling,        option: margin
  classification     workflow                  preprocessing,    between customer
  model, and                                   model training,   purchase cost and
  image-processing                             and evaluation    downstream partner
  pipeline                                                       realization.
                                                                 Requires validation
                                                                 of operating costs,
                                                                 resale/processing
                                                                 value, and risk.

  Valuation rules    Collector registration    Hosting,          Possible future
  and available      and collection-management database, image   option: service or
  market/partner     workflow                  storage, backups, transaction fee
  pricing references                           and network usage charged to a
                                                                 downstream partner.
                                                                 Requires partner
                                                                 agreement and
                                                                 commercial
                                                                 validation.

  PostgreSQL         Direct coordination with  Physical          Possible future
  database and       collection and            inspection,       option:
  digital records    recycling/refurbishment   pickup,           institutional or
                     partners                  transportation,   bulk collection
                                               and handling      contracts. This is
                                                                 not part of the
                                                                 confirmed initial
                                                                 scope.

  Collection network Location-based pickup     Collector         No subscription,
  and partner        planning, where available incentives,       commission, or fee
  relationships                                operational       amount is
                                               support, and      established at this
                                               customer          stage.
                                               assistance        

  Development team                             Security,         
  and operational                              monitoring, and   
  knowledge                                    system            
                                               maintenance       
  ----------------------------------------------------------------------------------

## 3. Explanation of the Nine Building Blocks

### 3.1 Customer Segments

**Primary segments**

1.  **Households and individual e-waste sellers**
    -   People who want to sell or responsibly dispose of discarded
        electronic items.
    -   They submit item images and details, review a provisional
        estimate, and decide whether to proceed.
2.  **Informal e-waste collectors**
    -   Collectors who need registration, collection-request management,
        item records, and transfer tracking.
    -   The platform is intended to improve their connection with
        authorized recycling and refurbishment channels.
3.  **Authorized recycling and refurbishment partners**
    -   Facilities that receive collected e-waste for appropriate
        downstream handling.
    -   The platform records transfers and identifies the receiving
        partner.

**Potential future segment:** Institutional or commercial e-waste
generators may be considered after the initial household-focused
workflow is validated. They are not established as a primary segment in
the current synopsis.

### 3.2 Value Propositions

  -----------------------------------------------------------------------
  Segment                             Value delivered
  ----------------------------------- -----------------------------------
  Households and individual sellers   Submit multi-angle images, receive
                                      a provisional purchase estimate,
                                      review an offer, and request
                                      collection through a web platform.

  Informal collectors                 Register, manage collection
                                      requests, record collected
                                      materials, track handovers, and
                                      participate in the formal recycling
                                      chain.

  Authorized recycling/refurbishment  Receive collected items through a
  partners                            recorded transfer process and
                                      obtain clearer information about
                                      collection status and handovers.
  -----------------------------------------------------------------------

The image-based estimate is **provisional**. A physical inspection is
required before the final offer is confirmed, and the customer must
approve that final offer. Images must not be treated as proof of
internal device condition or functionality.

### 3.3 Channels

The proposed channels are:

-   A responsive, mobile-friendly web application.
-   Customer item-submission and collection-request workflows.
-   Collector registration and collection-management workflows.
-   Coordination with collection partners and authorized downstream
    facilities.
-   Location-based services for pickup planning, where available.

A native mobile application is not specified as part of the initial
project scope.

### 3.4 Customer Relationships

The system is designed to support:

-   Self-service item submission and image upload.
-   Display of predicted category, visible condition, and provisional
    estimate.
-   Customer review and confirmation of interest.
-   Physical inspection and customer approval of the final offer.
-   Collection-status and handover updates.
-   Collector registration and collection-request management.
-   Manual review when an image prediction is uncertain or has low
    confidence.

### 3.5 Revenue Streams

The current project documents describe the operational direct-purchase
model but do **not** define a confirmed commercial revenue stream.

The following are possible business hypotheses only:

1.  **Purchase-and-transfer margin:** The platform operator purchases an
    item from the customer and transfers it to an authorized partner.
    Any margin depends on the actual purchase cost, inspection outcome,
    downstream realization, logistics, and operating costs.
2.  **Partner service or transaction fee:** A partner may pay for
    collection coordination or documented transfers, subject to a
    negotiated agreement.
3.  **Institutional collection contracts:** Organizations may pay for
    coordinated collection and traceability services if this segment is
    pursued in a future phase.

These options must not be represented as implemented features or
confirmed income. The team must validate willingness to pay, partner
economics, and operational feasibility before selecting a revenue model.

### 3.6 Key Resources

-   Web application and backend.
-   Database-backed user, item, collection, payment/incentive, and
    handover records.
-   Labelled e-waste image dataset.
-   Image-classification model and image-preprocessing pipeline.
-   Visible-condition assessment rubric.
-   Transparent valuation rules and available pricing references.
-   Collection and transportation capacity.
-   Relationships with authorized recycling and refurbishment
    facilities.
-   Development and operational team.

### 3.7 Key Activities

-   Collecting, labelling, and maintaining e-waste images.
-   Training or fine-tuning and evaluating the image-classification
    model.
-   Checking image quality and assessing visible condition.
-   Calculating provisional estimates using configured rules and
    available pricing data.
-   Managing customer offers and collection requests.
-   Coordinating physical inspection and final-offer approval.
-   Recording pickup, payment/incentive status, and handovers.
-   Transferring collected items to appropriate recycling or
    refurbishment partners.
-   Monitoring classification performance, valuation error, workflow
    completion, and response time.

### 3.8 Key Partnerships

The proposed ecosystem may involve:

-   Informal collectors and collection partners.
-   Authorized recycling facilities.
-   Authorized refurbishment facilities.
-   Providers of market or partner pricing information.
-   Map/location service providers.

These are **required or potential partner categories**, not evidence of
signed agreements. Specific organizations, responsibilities, service
levels, and commercial terms must be identified and confirmed by the
team.

### 3.9 Cost Structure

Expected cost categories include:

-   Application development and maintenance.
-   Image dataset sourcing, collection, labelling, and preparation.
-   Model training, testing, and evaluation.
-   Hosting, database, image storage, backups, and network services.
-   Physical inspection and item handling.
-   Pickup, transportation, and logistics.
-   Collector incentives and operational coordination.
-   Customer support, manual review, and partner coordination.
-   Security, monitoring, and maintenance.

No cost estimates are included because the project documents do not
provide validated cost figures.

## 4. Direct-Purchase Operating Model

The following sequence reflects the purchase and collection workflow in
the project documents:

1.  **Customer submission:** The customer uploads multi-angle images and
    item details.
2.  **Identification and estimate:** The system predicts the item
    category, assesses visible condition, and generates a provisional
    estimate using configured rules and available pricing data.
3.  **Offer review:** The customer reviews the estimate and confirms
    interest in proceeding.
4.  **Physical inspection:** The item is inspected to assess its actual
    condition.
5.  **Final offer and approval:** A final offer is presented; the
    purchase proceeds only after customer approval.
6.  **Collection and transfer:** The item is collected, payment and
    handover details are recorded, and the receiving partner is
    identified.
7.  **Downstream handling:** The item is transferred to an appropriate
    authorized recycling or refurbishment partner.

## 5. Business Model Assumptions

The following assumptions require validation during project development
or a future pilot:

-   Customers are willing to submit clear multi-angle photographs and
    relevant item details.
-   The selected image categories can be identified with useful
    performance from the available dataset.
-   Visible-condition assessment can provide useful input to a
    provisional estimate without claiming to establish device
    functionality.
-   Suitable pricing references can be obtained and maintained.
-   Physical inspection and customer approval can be incorporated into
    the purchase workflow.
-   Informal collectors and authorized downstream partners are willing
    and able to participate.
-   Collection and transportation can be coordinated at an operationally
    feasible cost.
-   Digital handover records can be captured consistently.

## 6. Validation Questions

Before treating this canvas as a commercial business plan, the team
should investigate:

1.  Which e-waste categories will be accepted in the initial pilot?
2.  Which authorized recycling and refurbishment facilities can receive
    the selected categories?
3.  Which pricing references are available, how frequently are they
    updated, and who maintains them?
4.  Who funds the direct purchase from customers?
5.  Who performs physical inspection and determines the final offer?
6.  Who bears the cost and risk of pickup, transportation, storage, and
    rejected items?
7.  How will collector incentives be calculated, funded, and recorded?
8.  Would downstream partners pay a service or transaction fee, and for
    which service?
9.  What evidence is needed to demonstrate reliable handover and
    downstream receipt?

## 7. Alignment with the Project Scope

  -----------------------------------------------------------------------
  Project element                     Business-model relevance
  ----------------------------------- -----------------------------------
  Multi-angle image upload            Enables customer item submission
                                      and image-based identification.

  Category and visible-condition      Supports a more informed
  prediction                          provisional estimate.

  Transparent valuation rules and     Explains how the provisional
  available pricing data              estimate is generated.

  Physical inspection and customer    Protects the distinction between
  approval                            estimate and confirmed purchase
                                      value.

  Pickup and collector coordination   Connects customer submissions with
                                      collection operations.

  Digital handover records            Improves traceability and
                                      accountability.

  Authorized recycling/refurbishment  Provides the downstream route for
  partners                            collected items.

  Collector incentives                Supports participation by informal
                                      collectors; the incentive formula
                                      remains to be defined.
  -----------------------------------------------------------------------

## 8. Conclusion

The proposed business model is a web-based, direct-purchase and
collection coordination platform connecting individual e-waste sellers,
informal collectors, and authorized recycling or refurbishment partners.
Its central value lies in combining image-based identification,
provisional valuation, pickup coordination, and digital handover
records.

The operational workflow is described in the project synopsis and Zeroth
Review. However, commercial monetization, partner agreements, pricing
sources, and operating costs remain open decisions. These must be
validated before the project can claim a finalized or commercially
proven business model.

## 9. Source Basis and Document Status

This BMC is based on:

-   **BCS586 Synopsis -- Smart E-Waste Recycling and Collection
    System:** project abstract, direct-purchase model, customer and
    collector workflows, and system requirements.
-   **Smart E-Waste Recycling and Collection System -- Zeroth Review:**
    problem statement, proposed system, applications, system
    architecture, valuation workflow, purchase and collection workflow,
    and data/pricing inputs.

**Status:** Project business-model draft. Revenue mechanisms, partner
identities, commercial terms, and cost estimates require team
validation.
