# Smart E-Waste Recycling and Collection System

## Document 09 -- AI/ML Technical Document

**Project:** Smart E-Waste Recycling and Collection System\
**Document ID:** AIML-09\
**Version:** 1.0\
**Status:** Proposed technical design\
**Selected implementation stack:** PyTorch, OpenCV, Python, FastAPI\
**Model candidates:** ResNet18 or MobileNet

------------------------------------------------------------------------

## 1. Purpose

This document describes the proposed AI/ML design for identifying
e-waste categories and assessing visible item condition from
customer-uploaded, multi-angle images. It also defines how the AI output
connects to the system's provisional valuation process, dataset
preparation, model training, evaluation, deployment, and human-review
workflow.

The project source specifies an image-classification approach but does
not prescribe a fixed dataset, final model architecture, trained
weights, or validated pricing source. These must be selected,
implemented, documented, and evaluated by the project team.

## 2. AI/ML objectives

The AI/ML component is intended to:

1.  Identify common e-waste categories from customer-uploaded images
    captured from multiple angles.
2.  Assess visible item condition and visible damage indicators.
3.  Return a prediction with confidence information so uncertain cases
    can be flagged for human review.
4.  Supply category and visible-condition information to a transparent
    rule-based valuation module.
5.  Preserve the distinction between image-based assessment and physical
    inspection.

The model must not claim to verify internal damage or device
functionality from photographs alone.

## 3. Scope of the AI/ML component

### 3.1 In scope

-   Image upload validation and image-quality checks.
-   Image preprocessing using OpenCV.
-   Dataset collection, labelling, cleaning, and organization.
-   Training or fine-tuning an image-classification model.
-   Category prediction.
-   Visible-condition assessment, according to the team's selected
    rubric.
-   Confidence-based uncertainty handling.
-   Evaluation using held-out test images.
-   Returning structured assessment output to the FastAPI backend.
-   Supplying assessment data to the provisional valuation engine.

### 3.2 Out of scope for the initial prototype

-   Confirming whether a device powers on or works correctly using
    images alone.
-   Detecting hidden/internal component damage.
-   Guaranteeing a purchase price from an image prediction.
-   Automatically making the final purchase decision.
-   Claiming a specific accuracy level before evaluation.
-   Treating the model's prediction as a replacement for physical
    inspection.

## 4. Input categories and image requirements

The source review identifies the following common categories for the
prototype:

  Category     Example items
  ------------ -------------------------------------------
  Phones       Mobile phones and smartphones
  Computers    Laptops and desktop computers
  TVs          Television sets and displays
  Cables       Electronic cables and wires
  Appliances   Selected electronic/electrical appliances

The team must define the exact item list and class-label mapping before
dataset annotation. Categories should be selected according to the items
that can be collected and represented adequately in the available
dataset.

### 4.1 Multi-angle image capture

The source requires multiple views of the same item, including
whole-device and close-up photographs. The interface should provide
capture guidance so that users submit useful images.

Recommended capture guidance:

-   Capture the complete item from the front.
-   Capture the back or rear surface.
-   Capture side views where relevant.
-   Capture close-ups of visible damage, cracks, dents, ports, or other
    relevant areas.
-   Use sufficient lighting and keep the item in focus.
-   Avoid images that are excessively blurred, dark, obstructed, or
    unrelated to the submitted item.

These are proposed user instructions to support image quality; the exact
number of required images per category should be established during
implementation and testing.

### 4.2 Image-quality checks

Before inference, the image-processing pipeline should check:

-   Whether the uploaded file can be decoded as an image.
-   Whether the dimensions meet the model's minimum input requirements.
-   Whether the image is excessively blurred or too dark, if such checks
    are implemented.
-   Whether the image is likely to be empty, corrupted, or unrelated to
    the submission.
-   Whether enough usable views have been submitted for the selected
    item workflow.

An image failing validation should be rejected or returned for
re-upload. A low-quality image should not silently produce a confident
assessment.

## 5. Dataset preparation

### 5.1 Dataset source

The source documents require the team to collect or source labelled
e-waste images. They do not identify a fixed dataset. Therefore, the
team must select a dataset and document:

-   Dataset name and source.
-   Collection or download date.
-   Applicable usage and licensing conditions.
-   Categories represented.
-   Number of images per category.
-   Image acquisition conditions and known limitations.
-   Any filtering, relabelling, or preprocessing performed.

Do not describe an unselected dataset as the project's confirmed
dataset.

### 5.2 Dataset organization

A proposed folder organization is:

``` text
dataset/
├── train/
│   ├── phones/
│   ├── computers/
│   ├── tvs/
│   ├── cables/
│   └── appliances/
├── validation/
│   ├── phones/
│   ├── computers/
│   ├── tvs/
│   ├── cables/
│   └── appliances/
└── test/
    ├── phones/
    ├── computers/
    ├── tvs/
    ├── cables/
    └── appliances/
```

This is a proposed organization. If a separate validation split is used,
its purpose and split proportions must be documented.

### 5.3 Labelling

Each image must have a consistent category label. The team should
establish annotation instructions so that similar items receive the same
label.

For visible condition, use the team's selected rubric:

  -----------------------------------------------------------------------
  Label                               Definition
  ----------------------------------- -----------------------------------
  Good                                Little or no visible external
                                      damage

  Mild                                Minor scratches, dents, cracks, or
                                      visible wear

  Damaged                             Major visible damage, broken
                                      components, or severe deformation
  -----------------------------------------------------------------------

These labels describe visible physical condition only. They do not
indicate whether an item is functional, repairable, or internally
damaged.

The rubric is a team-selected implementation decision; the source review
requires a consistent condition-assessment rubric but does not prescribe
these exact three labels.

### 5.4 Dataset cleaning

Before training:

1.  Remove unreadable or corrupted images.
2.  Identify and handle duplicate images.
3.  Check for incorrect or inconsistent labels.
4.  Review images that do not clearly belong to a category.
5.  Check image quality and class distribution.
6.  Record exclusions and any dataset transformations.

### 5.5 Class balance and data leakage

Check the number of examples available for each category and condition
label. Document class imbalance and avoid allowing near-duplicate images
of the same physical item to appear across training and test splits.

Where multiple images show the same physical device, keep all views of
that device within the same data split. This reduces the risk of overly
optimistic evaluation caused by the model seeing almost identical images
during training and testing.

### 5.6 Train, validation, and test separation

-   **Training set:** Used to fit model parameters.
-   **Validation set:** Used to compare configurations and select model
    settings, if used.
-   **Test set:** Held aside for final evaluation.

The test set must remain separate from model fitting and model-selection
decisions. Record the split method and random seed so that the
experiment can be reproduced.

## 6. Image preprocessing

OpenCV may be used for image reading, validation, resizing, and other
preprocessing operations.

A proposed preprocessing sequence is:

1.  Receive image file from the backend.
2.  Decode the image and verify that it is readable.
3.  Correct orientation where required.
4.  Convert the image to the colour representation expected by the
    model.
5.  Resize or crop to the input dimensions required by the selected
    model.
6.  Convert pixel values to tensors.
7.  Apply the normalization required by the selected model and its
    pretrained weights.
8.  Apply training-only augmentation where appropriate.

The exact input dimensions and normalization values must match the
selected model configuration. Do not assume that all candidate models
use identical preprocessing.

### 6.1 Data augmentation

Training augmentation may be used to improve robustness to ordinary
capture variations. Candidate transformations include:

-   Small rotations.
-   Horizontal flips where the transformation does not change the
    meaning of the class.
-   Moderate brightness and contrast changes.
-   Cropping and scaling that preserve the relevant item features.

Augmentation must not create unrealistic images or remove important
damage evidence. Validation and test images must use deterministic
evaluation preprocessing rather than random training augmentation.

## 7. Model selection

The selected implementation stack includes PyTorch, and the team is
considering ResNet18 or MobileNet as model candidates.

  -----------------------------------------------------------------------
  Candidate               Role in the project     Selection consideration
  ----------------------- ----------------------- -----------------------
  ResNet18                Candidate               Evaluate classification
                          image-classification    performance and CPU
                          architecture            inference cost

  MobileNet               Candidate               Evaluate suitability
                          image-classification    for a lightweight
                          architecture            prototype and inference
                                                  cost
  -----------------------------------------------------------------------

The source review does not mandate either architecture. The team should
compare candidates using the same dataset splits and evaluation
procedure, then select based on measured performance, model size,
inference time, and available hardware.

### 7.1 Proposed model outputs

The model output should include:

-   Predicted e-waste category.
-   Class scores or confidence information.
-   Model version.
-   Processing status.

Visible-condition assessment may be implemented as a separate classifier
or as an additional prediction task. The final design must specify which
approach is used and how the condition labels are trained and evaluated.

A confidence score is a model output, not a guarantee that a prediction
is correct.

## 8. Training workflow

A proposed training workflow is:

1.  Confirm the category list and visible-condition rubric.
2.  Collect or source labelled images.
3.  Clean and organize the dataset.
4.  Check image quality and class distribution.
5.  Split the dataset into training, validation, and test sets.
6.  Select a candidate model and record its configuration.
7.  Load model weights or initialize the model according to the selected
    training approach.
8.  Train or fine-tune using the training set.
9.  Monitor training and validation performance.
10. Select the model configuration using validation results.
11. Evaluate the selected model once on the held-out test set.
12. Record metrics, limitations, and the model version.
13. Package the selected model for backend inference.

The team must retain experiment details such as dataset version, model
architecture, preprocessing configuration, training settings, and
evaluation results.

## 9. Inference and confidence handling

### 9.1 Inference flow

``` text
Customer submits item details and multi-angle images
                         |
                         v
             Backend validates upload
                         |
                         v
              OpenCV image processing
                         |
                         v
               PyTorch model inference
                         |
                         v
       Category and visible-condition output
                         |
                         v
          Confidence and quality checks
                    /          \
                   /            \
          Sufficient evidence   Uncertain result
                 |                   |
                 v                   v
       Assessment returned     Flag for human review
                 \                   /
                  \                 /
                   v               v
               Valuation workflow
```

This is the proposed processing flow. The exact confidence threshold
must be selected using validation data and documented; it must not be
chosen solely to make the model appear more accurate.

### 9.2 Low-confidence predictions

When confidence is below the configured threshold, or image quality is
insufficient:

-   Mark the assessment as requiring review.
-   Avoid presenting the result as a confirmed category or condition.
-   Request additional images or route the case for human review.
-   Record the reason for review where available.
-   Do not silently convert an uncertain result into a normal successful
    assessment.

### 9.3 Multiple views of one item

The source requires multiple views of the same item. The implementation
must define how predictions from multiple images are combined.

Possible approaches include: - Predict each image and aggregate class
scores. - Select a representative image after quality checks. - Use a
model design that accepts multiple views.

The team must select and evaluate one approach. Do not treat the images
of one item as separate submitted items unless the workflow explicitly
requires it.

## 10. Provisional valuation integration

The AI component supplies category and visible-condition information to
a separate valuation module. It should not independently invent or
guarantee a purchase price.

### 10.1 Valuation inputs

The source review identifies these inputs:

-   Predicted item category.
-   Visible condition and damage indicators.
-   User-provided model or specifications, where available.
-   Weight or quantity, where relevant.
-   Configured price rules.
-   Available market or partner pricing data.
-   Physical inspection outcome for final pricing.
-   Customer approval of the final offer.
-   Recorded estimate and final offer.

### 10.2 Proposed valuation flow

``` text
Uploaded images + item details
              |
              v
Category and visible-condition assessment
              |
              v
Configured valuation rules and available price references
              |
              v
       Provisional estimate
              |
              v
      Customer reviews estimate
              |
              v
       Physical inspection
              |
              v
          Final offer
              |
              v
      Customer approval/rejection
```

The provisional valuation should be transparent about the information
and rules used. The system should retain the estimate and its basis for
later comparison with the final inspected offer.

### 10.3 Important limitation

The synopsis does not specify a fixed or validated pricing source. The
team must select, document, and check pricing inputs before valuation
evaluation. An estimate must not be presented as a guaranteed purchase
price.

## 11. Backend integration

The AI/ML component should be exposed to the FastAPI backend through a
service layer. The frontend should communicate with the backend rather
than loading model files or running inference directly in the browser.

A proposed module structure is:

``` text
backend/
├── app/
│   ├── services/
│   │   ├── image_service.py
│   │   ├── image_quality_service.py
│   │   ├── assessment_service.py
│   │   └── valuation_service.py
│   ├── ml/
│   │   ├── preprocessing.py
│   │   ├── model_loader.py
│   │   ├── inference.py
│   │   └── labels.py
│   └── api/
│       └── v1/
│           └── endpoints/
│               └── assessments.py
└── model_artifacts/
    ├── model_weights/
    └── model_metadata/
```

This is a proposed organization. Model files and dataset files should be
stored outside public static directories.

### 11.1 Assessment response structure

A proposed backend response is:

``` json
{
  "assessment_id": "assessment-uuid",
  "item_id": "item-uuid",
  "predicted_category": "computer",
  "visible_condition": "mild",
  "confidence": 0.87,
  "review_required": false,
  "model_version": "model-version",
  "status": "completed"
}
```

All values are illustrative. Actual output fields should match the
implemented model and database schema. If condition prediction is not
implemented, the API must not fabricate a condition result.

### 11.2 Asynchronous processing

For a small prototype, inference may be executed within the API request
if measured processing time and resource use are acceptable. If
inference becomes slow or concurrent uploads cause delays, the team may
introduce a background task queue.

The implementation must return a clear processing status when work is
queued. It must not report an assessment as completed before inference
has finished.

## 12. Model evaluation

The source review identifies the following classification metrics:

  Metric      Purpose
  ----------- --------------------------------------
  Accuracy    Correct item-category predictions
  Precision   Reliability of predicted categories
  Recall      Coverage of items in each category
  F1-score    Balance between precision and recall

The team should report per-class results as well as aggregate results
where appropriate. A confusion matrix can help identify categories that
are frequently confused.

### 12.1 Valuation evaluation

**Valuation error** measures the difference between the provisional
estimate and the final offer determined after physical inspection.

The team must define the exact error calculation and report the number
of evaluated items, the units, and any exclusions. Do not report
valuation quality without actual estimate and final-inspection records.

### 12.2 Workflow evaluation

The source review also calls for evaluation of workflow completion and
response time. Measure the time required to submit, review, and record
collection, and assess whether the required collection and handover
records are complete.

### 12.3 Reporting template

Record results in a table such as:

  -----------------------------------------------------------------------
  Evaluation item         Measured result         Test-set / sample
                                                  details
  ----------------------- ----------------------- -----------------------
  Classification accuracy To be measured          To be documented

  Precision               To be measured          Per-class and/or
                                                  aggregate

  Recall                  To be measured          Per-class and/or
                                                  aggregate

  F1-score                To be measured          Per-class and/or
                                                  aggregate

  Valuation error         To be measured          Compared with final
                                                  inspected offer

  Workflow completion     To be measured          Defined workflow sample
  time                                            

  Inference response time To be measured          Hardware and test
                                                  conditions
  -----------------------------------------------------------------------

No performance values are pre-filled because the model has not been
evaluated in this document.

## 13. Runtime and hardware considerations

The source requirements specify an Intel Core i5 processor or
equivalent, 8 GB RAM, 256 GB SSD, internet connectivity, and a
smartphone or digital camera for capturing item images. The initial
prototype focus includes CPU-capable inference where practical.

The team should therefore:

-   Measure inference time on the actual development/deployment
    hardware.
-   Monitor memory use during model loading and inference.
-   Compare ResNet18 and MobileNet using the same evaluation conditions.
-   Resize images to the selected model's required input size.
-   Avoid loading multiple copies of the model unnecessarily.
-   Consider batching only if it improves measured throughput without
    making the user workflow impractical.

A GPU is not assumed to be available.

## 14. Model versioning and reproducibility

For every trained model, retain:

-   Model architecture and version.
-   Model weight file identifier.
-   Dataset source and version.
-   Category-label mapping.
-   Visible-condition label mapping, if implemented.
-   Image preprocessing and normalization configuration.
-   Training configuration and random seed.
-   Validation and test metrics.
-   Training date and responsible team member.

Each assessment record should identify the model version used. If a new
model is deployed, earlier assessment records should remain associated
with the model version that generated them.

## 15. Failure handling

  -----------------------------------------------------------------------
  Failure condition                   Expected handling
  ----------------------------------- -----------------------------------
  Unsupported or corrupt image        Reject upload and request a
                                      supported image

  Image too small or unusable         Request a clearer image

  Insufficient views                  Ask for additional views where
                                      required

  Model unavailable                   Mark assessment as failed or
                                      pending retry

  Low-confidence prediction           Flag for human review

  Unknown category                    Return an uncertain/unsupported
                                      result rather than inventing a
                                      class

  Preprocessing failure               Record a safe error and prevent
                                      invalid inference

  Valuation inputs unavailable        Do not fabricate a price; indicate
                                      that an estimate cannot currently
                                      be generated
  -----------------------------------------------------------------------

Errors should be logged without exposing private user data, image
storage credentials, or internal stack traces to the client.

## 16. AI/ML implementation milestones

1.  Finalize the prototype categories and visible-condition rubric.
2.  Select and document the image dataset.
3.  Create annotation and image-quality guidelines.
4.  Organize and split the dataset.
5.  Implement preprocessing using OpenCV.
6.  Train or fine-tune the candidate models using PyTorch.
7.  Compare ResNet18 and MobileNet, if both are implemented.
8.  Evaluate on held-out test images.
9.  Implement confidence and human-review handling.
10. Integrate inference with FastAPI.
11. Connect assessment outputs to the provisional valuation module.
12. Measure inference time and end-to-end workflow performance.
13. Document limitations and measured results.

## 17. Risks and limitations

-   Dataset size or quality may be insufficient for reliable
    classification.
-   Some categories may be underrepresented.
-   Different lighting, backgrounds, camera quality, and viewing angles
    may affect predictions.
-   Visible damage may be difficult to distinguish from shadows,
    reflections, or image artefacts.
-   A category prediction may be uncertain when items are visually
    similar.
-   Images cannot reliably establish internal damage or functionality.
-   Pricing references may be incomplete or inconsistent.
-   Model performance on the collected test set may not represent all
    real-world submissions.

These limitations should be documented in the final project report and
considered when interpreting model results.

## 18. Decisions pending from the team

1.  Exact item categories and supported subcategories.
2.  Selected dataset and its usage permissions.
3.  Dataset size and train/validation/test split strategy.
4.  Whether category and visible-condition prediction use one model or
    separate models.
5.  Final selection between ResNet18 and MobileNet, based on measured
    results.
6.  Required number of images and views per item category.
7.  Image-quality checks to implement.
8.  Confidence threshold and human-review procedure.
9.  Multi-view prediction aggregation method.
10. Exact valuation rules and documented pricing references.
11. Whether inference is synchronous or asynchronous.
12. Model artifact storage and versioning approach.

------------------------------------------------------------------------

## 19. Source alignment and implementation status

The source review defines the AI/ML workflow as collecting and labelling
images for selected e-waste categories, including different angles and
visible conditions; cleaning and organizing images; defining category
labels and a consistent condition rubric; training or fine-tuning an
image-classification model; testing it on held-out images; and
evaluating classification metrics, valuation error, workflow completion,
and response time.

It identifies multiple views, whole-device and close-up photographs,
common categories (phones, computers, TVs, cables, and appliances),
image-quality checks, labelled examples, separate training and test
images, capture guidance, and human review for uncertain predictions.

The source documents do not specify a fixed dataset, final model
architecture, confidence threshold, exact preprocessing parameters, or
validated pricing source. ResNet18, MobileNet, PyTorch, OpenCV, the
three visible-condition labels, and the module organization in this
document are proposed implementation choices or team decisions, not
source-mandated specifications.

The system must preserve the source's operational rule: image-based
estimates are provisional, do not confirm device functionality, and
final valuation requires physical inspection and customer approval.

------------------------------------------------------------------------

**End of Document 09 -- AI/ML Technical Document**
