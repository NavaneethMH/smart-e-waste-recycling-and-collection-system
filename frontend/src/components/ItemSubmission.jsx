import React, { useEffect, useRef, useState } from "react";
import { apiRequest, apiFormRequest } from "../services/api";
import { Camera, X } from "lucide-react";
import {
  Button, IconButton, Field, useFieldValidation, focusField, friendlyError, ErrorBanner,
  PageHeader, fmtMoney, useToast, StatusBadge, ToneIcon, readableNote, humanize
} from "./ui";
import { CATEGORIES, categoryLabel } from "../lib/impact";
import { CountUp } from "./motion";
import AssessmentScan from "./AssessmentScan";

// "" is accepted by the backend: no declared category, so the item goes to manual review
const CATEGORY_CHOICES = [
  ...CATEGORIES,
  { id: "", label: "Other or not sure", hint: "We'll review the photos by hand" },
];

const CONDITIONS = [
  { id: "Works, light wear", label: "Works", hint: "Turns on, light wear" },
  { id: "Minor faults", label: "Minor faults", hint: "Scratches or small faults" },
  { id: "Damaged or not working", label: "Damaged", hint: "Broken or won't turn on" },
];

const ANGLES = [
  { id: "front", title: "Front", required: true },
  { id: "rear", title: "Back" },
  { id: "side", title: "Side" },
  { id: "closeup", title: "Damage close-up" },
];

const MAX_PHOTO_MB = 10;
const EMPTY = {
  item_category: "phones",
  item_name: "",
  brand: "",
  model: "",
  condition: CONDITIONS[0].id,
  description: "",
  weight: "",
  quantity: "1",
};
const DRAFT_KEY = "ewaste:submit-draft";

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    return d && d.values ? d : null;
  } catch { return null; }
}

export default function ItemSubmission({ onItemSubmitted, onNavigateMap }) {
  const toast = useToast();
  const draft = useRef(loadDraft()).current;
  const [formData, setFormData] = useState(draft ? { ...EMPTY, ...draft.values } : EMPTY);
  const [draftRestored, setDraftRestored] = useState(Boolean(draft));
  const [images, setImages] = useState({ front: null, rear: null, side: null, closeup: null });
  const [photoError, setPhotoError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Item created but not yet assessed (e.g. upload failed): retry uploads to the same item
  const [pendingItemId, setPendingItemId] = useState(null);
  const [result, setResult] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [previews, setPreviews] = useState({});

  const { errors, bind, validateAll, clear } = useFieldValidation(formData, {
    item_name: (v) => (!v.trim() ? "Enter a name, such as the brand and model." : v.trim().length > 120 ? "Keep the name under 120 characters." : ""),
    weight: (v) => (v === "" ? "" : !(Number(v) > 0) ? "Enter a weight above 0, like 0.2 for a phone." : Number(v) > 500 ? "Enter a weight under 500 kg." : ""),
    quantity: (v) => (!Number.isInteger(Number(v)) || Number(v) < 1 || Number(v) > 1000 ? "Enter a whole number from 1 to 1000." : ""),
  });

  // Save text fields as a draft so a refresh or wrong click loses nothing
  useEffect(() => {
    const t = setTimeout(() => {
      const dirty = Object.keys(EMPTY).some((k) => formData[k] !== EMPTY[k]);
      if (dirty) localStorage.setItem(DRAFT_KEY, JSON.stringify({ values: formData, at: Date.now() }));
    }, 800);
    return () => clearTimeout(t);
  }, [formData]);

  // Keep a thumbnail URL for each chosen photo and release it when replaced
  useEffect(() => {
    const urls = {};
    Object.entries(images).forEach(([angle, file]) => {
      if (file) urls[angle] = URL.createObjectURL(file);
    });
    setPreviews(urls);
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
  }, [images]);

  const set = (name) => (e) => { setFormData((f) => ({ ...f, [name]: e.target.value })); clear(name); };

  const discardDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setFormData(EMPTY);
    setDraftRestored(false);
  };

  const handleImageChange = (angle, e) => {
    const file = e.target.files[0] || null;
    if (file && !file.type.startsWith("image/")) {
      setPhotoError("Choose an image file, such as a JPG or PNG photo.");
      return;
    }
    if (file && file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setPhotoError(`That photo is over ${MAX_PHOTO_MB} MB. Choose a smaller photo.`);
      return;
    }
    if (angle === "front") setPhotoError("");
    setImages((prev) => ({ ...prev, [angle]: file }));
  };

  const clearImage = (angle) => setImages((prev) => ({ ...prev, [angle]: null }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setResult(null);

    const { ok, firstBad } = validateAll();
    const photoMissing = !images.front;
    if (photoMissing) setPhotoError("Add a front photo. The AI needs it to assess the item.");
    if (!ok) { focusField(`sub-${firstBad}`); return; }
    if (photoMissing) { focusField("photo-front"); return; }

    const files = ANGLES.map((a) => images[a.id]).filter(Boolean);
    setLoading(true);
    try {
      let itemId = pendingItemId;
      let itemName = formData.item_name.trim();
      if (!itemId) {
        const notes = [`Condition (customer): ${formData.condition}.`, formData.description.trim()].filter(Boolean).join(" ");
        const payload = {
          item_category: formData.item_category,
          item_name: itemName,
          brand: formData.brand.trim() || null,
          model: formData.model.trim() || null,
          description: notes,
          weight: formData.weight ? parseFloat(formData.weight) : null,
          quantity: parseInt(formData.quantity, 10) || 1,
        };
        const created = await apiRequest("/items/", "POST", payload);
        itemId = created.id;
        itemName = created.item_name;
        setPendingItemId(itemId);
      }

      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      const assessed = await apiFormRequest(`/items/${itemId}/upload-and-assess`, fd);
      setPendingItemId(null);
      setResult({ ...assessed, itemName });
      toast(assessed.success ? `${itemName} assessed. Offers are ready to compare.` : `${itemName} could not be accepted.`,
        assessed.success ? "success" : "error");
      setImages({ front: null, rear: null, side: null, closeup: null });
      setFileInputKey((k) => k + 1);
      setFormData(EMPTY);
      localStorage.removeItem(DRAFT_KEY);
      setDraftRestored(false);
      requestAnimationFrame(() => document.getElementById("submit-result")?.focus());
    } catch (err) {
      setError(friendlyError(err, "We couldn't submit the item."));
    } finally {
      setLoading(false);
    }
  };

  const conf = result?.assessment?.confidence_score;

  return (
    <div className="view-container">
      <PageHeader
        title="Add an item"
        description="Describe the device and add photos. The AI gives a provisional assessment and organisations send offers."
      />

      {result && (
        <section id="submit-result" tabIndex={-1} className={`banner ${result.success ? "banner-success" : "banner-error"}`} aria-live="polite">
          <ToneIcon tone={result.success ? "success" : "error"} />
          <div className="banner-text stack-2">
            {result.success ? (
              <>
                <strong>{result.itemName} was assessed.</strong>
                <dl className="result-figures">
                  <div><dt>Category</dt><dd>{categoryLabel(result.assessment.predicted_category)}</dd></div>
                  <div><dt>Visible condition</dt><dd>{humanize(result.assessment.visible_condition) || "—"}</dd></div>
                  <div>
                    <dt>Our estimate</dt>
                    <dd><CountUp value={Number(result.reference_valuation?.provisional_amount || 0)} format={fmtMoney} /></dd>
                  </div>
                  <div><dt>Organisation offers</dt><dd>{result.marketplace_offers.length}</dd></div>
                </dl>
                {conf != null && (
                  <div className="confidence">
                    <div className="confidence-row">
                      <span>AI confidence</span>
                      <span>{(conf * 100).toFixed(0)}%</span>
                    </div>
                    <div className="confidence-bar" aria-hidden="true">
                      <div className={`confidence-fill ${conf < 0.6 ? "low" : ""}`} style={{ width: `${Math.round(conf * 100)}%` }} />
                    </div>
                  </div>
                )}
                <span><StatusBadge status="estimate" label="AI estimate" /> A collector confirms the condition at pickup.</span>
                {result.assessment.manual_review_required && (
                  <span>Flagged for manual review. {readableNote(result.assessment.review_notes)}</span>
                )}
              </>
            ) : (
              <>
                <strong>We can't accept {result.itemName}.</strong>
                <ul className="reason-list">
                  {(result.rejection_reasons || []).map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </>
            )}
          </div>
          <div className="banner-actions">
            <button type="button" className="primary-btn btn-sm" onClick={() => onItemSubmitted && onItemSubmitted()}>
              {result.success ? "Compare offers" : "Go to my submissions"}
            </button>
          </div>
        </section>
      )}

      <div className="form-page">
        <form onSubmit={handleSubmit} className="panel form-card" noValidate aria-labelledby="sub-form-title">
          <h2 id="sub-form-title" className="visually-hidden">Item details and photos</h2>

          {draftRestored && (
            <div className="banner banner-info draft-note">
              <ToneIcon tone="info" />
              <p className="banner-text">Draft restored from your last visit. Photos are not saved, so add them again.</p>
              <button type="button" className="ghost-btn btn-sm" onClick={discardDraft}>Discard draft</button>
            </div>
          )}
          {error && (
            <ErrorBanner
              message={pendingItemId ? `${error.message} Your item details are saved, so you only need to retry the photos.` : error.message}
              details={error.details}
            />
          )}

          <fieldset className="form-section" style={{ border: "none", padding: 0, margin: 0 }}>
            <legend className="form-section-title">What are you recycling?</legend>
            <div className="choice-grid" role="radiogroup" aria-label="Category">
              {CATEGORY_CHOICES.map((c) => (
                <label key={c.id || "other"} className="choice">
                  <input type="radio" name="item_category" value={c.id}
                    checked={formData.item_category === c.id} onChange={set("item_category")} />
                  <span>
                    <span className="choice-title">{c.label}</span>
                    <span className="choice-hint">{c.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="field-hint">
              Batteries on their own aren't collected here.{" "}
              {onNavigateMap
                ? <button type="button" className="link-btn" onClick={onNavigateMap}>Find a drop-off point</button>
                : "Take them to a drop-off point."}
            </p>
          </fieldset>

          <div className="form-section">
            <h3 className="form-section-title">About the item</h3>
            <Field id="sub-item_name" label="Item name" required error={errors.item_name}>
              <input className="form-input" type="text" autoComplete="off" placeholder="Dell Inspiron 15"
                value={formData.item_name} onChange={set("item_name")} {...bind("item_name")} />
            </Field>
            <div className="form-row">
              <Field id="sub-brand" label="Brand" optional>
                <input className="form-input" type="text" placeholder="Dell" value={formData.brand} onChange={set("brand")} />
              </Field>
              <Field id="sub-model" label="Model" optional>
                <input className="form-input" type="text" placeholder="5570" value={formData.model} onChange={set("model")} />
              </Field>
            </div>

            <fieldset className="choice-group" style={{ border: "none", padding: 0, margin: 0 }}>
              <legend className="field-label">Condition</legend>
              <div className="choice-grid">
                {CONDITIONS.map((c) => (
                  <label key={c.id} className="choice">
                    <input type="radio" name="condition" value={c.id}
                      checked={formData.condition === c.id} onChange={set("condition")} />
                    <span>
                      <span className="choice-title">{c.label}</span>
                      <span className="choice-hint">{c.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="form-row">
              <Field id="sub-weight" label="Weight (kg)" optional error={errors.weight}
                hint="Some organisations price by weight. A phone is about 0.2 kg.">
                <input className="form-input" type="number" inputMode="decimal" step="0.01" min="0.01" placeholder="2.1"
                  value={formData.weight} onChange={set("weight")} {...bind("weight")} />
              </Field>
              <Field id="sub-quantity" label="Quantity" required error={errors.quantity}>
                <input className="form-input" type="number" inputMode="numeric" min="1" max="1000"
                  value={formData.quantity} onChange={set("quantity")} {...bind("quantity")} />
              </Field>
            </div>

            <Field id="sub-description" label="Damage and missing parts" optional
              hint="Cracks, missing chargers or batteries, screen problems.">
              <textarea className="form-textarea" rows={3} value={formData.description} onChange={set("description")} />
            </Field>
          </div>

          <fieldset className="form-section" style={{ border: "none", padding: 0, margin: 0 }}
            aria-describedby={photoError ? "photo-error" : "photo-hint"}>
            <legend className="form-section-title">Photos</legend>
            <p id="photo-hint" className="field-hint">
              The front photo is required. More angles give a more accurate assessment. Use good light and avoid blur.
            </p>
            <ul className="angles-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {ANGLES.map((angle) => {
                const file = images[angle.id];
                const bad = angle.required && photoError && !file;
                return (
                  <li key={angle.id} className="angle-slot">
                    <label className={`angle-box ${file ? "filled" : ""} ${bad ? "has-error" : ""}`}>
                      {previews[angle.id]
                        ? <img src={previews[angle.id]} alt={`${angle.title} photo preview`} />
                        : (
                          <>
                            <Camera size={24} aria-hidden="true" />
                            <span className="angle-name">{angle.title}</span>
                            <span className="angle-req">{angle.required ? "Required" : "Optional"}</span>
                          </>
                        )}
                      <input
                        id={`photo-${angle.id}`}
                        type="file"
                        accept="image/*"
                        key={`${angle.id}-${fileInputKey}-${file ? "set" : "empty"}`}
                        aria-label={`${file ? "Replace" : "Add"} ${angle.title.toLowerCase()} photo${angle.required ? " (required)" : ""}`}
                        aria-invalid={bad || undefined}
                        onChange={(e) => handleImageChange(angle.id, e)}
                      />
                    </label>
                    {file && (
                      <IconButton className="angle-actions-btn" wrapClassName="angle-actions" label={`Remove ${angle.title.toLowerCase()} photo`}
                        icon={X} onClick={() => clearImage(angle.id)} tooltipSide="left" />
                    )}
                    <p className="angle-caption">{file ? file.name : angle.title}</p>
                  </li>
                );
              })}
            </ul>
            {photoError && <p id="photo-error" className="field-error" role="alert">{photoError}</p>}
          </fieldset>

          {loading && (
            <AssessmentScan
              saved={Boolean(pendingItemId)}
              photos={ANGLES.filter((a) => previews[a.id]).map((a) => ({ id: a.id, url: previews[a.id] }))}
            />
          )}

          <div className="form-actions">
            <Button type="submit" busy={loading} busyLabel="Uploading and assessing…">
              {pendingItemId ? "Retry photo upload" : "Submit for assessment"}
            </Button>
          </div>
        </form>

        <aside className="form-aside" aria-labelledby="aside-title">
          <div className="panel panel-muted stack-2">
            <h2 id="aside-title" className="section-title">What happens next</h2>
            <ol className="aside-list">
              <li>The AI estimates the category and condition from your photos.</li>
              <li>Verified organisations send provisional offers.</li>
              <li>You choose an offer and request a pickup.</li>
              <li>A collector inspects the item and confirms the final offer.</li>
            </ol>
            <p className="small muted">Valuations are provisional until physical inspection.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
