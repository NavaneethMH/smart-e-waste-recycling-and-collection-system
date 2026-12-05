import React, { useEffect, useState } from "react";
import { apiRequest, apiFormRequest } from "../services/api";
import { Camera, AlertCircle, CheckCircle, Info, X } from "lucide-react";

const CATEGORIES = [
  { id: "phones", label: "Phones (Smartphones, Mobiles)" },
  { id: "computers", label: "Computers (Laptops, Desktops, Cabinets)" },
  { id: "tvs", label: "TVs & Displays" },
  { id: "cables", label: "Cables, Chargers & Wires" },
  { id: "appliances", label: "Small Appliances (Microwaves, Kettles)" }
];

const ANGLES = [
  { id: "front", title: "1. Front View", hint: "Required", required: true },
  { id: "rear", title: "2. Rear / Back View", hint: "Optional" },
  { id: "side", title: "3. Side / Edge View", hint: "Optional" },
  { id: "closeup", title: "4. Damage Close-up", hint: "Optional" }
];

export default function ItemSubmission({ onItemSubmitted }) {
  const [formData, setFormData] = useState({
    item_category: "phones",
    item_name: "",
    brand: "",
    model: "",
    description: "",
    weight: "",
    quantity: 1
  });

  const [images, setImages] = useState({
    front: null,
    rear: null,
    side: null,
    closeup: null
  });

  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Item created but not yet assessed (e.g. upload failed): retry uploads to the same item
  const [pendingItemId, setPendingItemId] = useState(null);
  const [result, setResult] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [previews, setPreviews] = useState({});

  // Keep a thumbnail URL for each chosen photo and release it when replaced
  useEffect(() => {
    const urls = {};
    Object.entries(images).forEach(([angle, file]) => {
      if (file) urls[angle] = URL.createObjectURL(file);
    });
    setPreviews(urls);
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
  }, [images]);

  const handleImageChange = (angle, e) => {
    const file = e.target.files[0] || null;
    setImages((prev) => ({ ...prev, [angle]: file }));
  };

  const clearImage = (angle, e) => {
    e.preventDefault();
    e.stopPropagation();
    setImages((prev) => ({ ...prev, [angle]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setResult(null);

    const files = ["front", "rear", "side", "closeup"].map((a) => images[a]).filter(Boolean);
    if (!images.front) {
      setErrorMsg("A front view photo is required for the AI assessment.");
      return;
    }
    setLoading(true);

    try {
      let itemId = pendingItemId;
      let itemName = formData.item_name;
      if (!itemId) {
        const payload = {
          item_category: formData.item_category,
          item_name: formData.item_name,
          brand: formData.brand || null,
          model: formData.model || null,
          description: formData.description || null,
          weight: formData.weight ? parseFloat(formData.weight) : null,
          quantity: parseInt(formData.quantity, 10) || 1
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
      setResult(assessed);
      setSuccessMsg(
        assessed.success
          ? `"${itemName}" was assessed. You can compare the organisation offers in My Submissions.`
          : `"${itemName}" was not accepted. See the reasons below.`
      );
      setImages({ front: null, rear: null, side: null, closeup: null });
      setFileInputKey((k) => k + 1);
      setFormData({
        item_category: "phones",
        item_name: "",
        brand: "",
        model: "",
        description: "",
        weight: "",
        quantity: 1
      });
    } catch (err) {
      setErrorMsg(err.message || "Submission failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-container">
      <div className="card-header">
        <h2>Submit E-Waste for AI Assessment</h2>
        <p className="card-desc">
          Capture multiple angles of the device to facilitate provisional category identification and visible condition assessment.
        </p>
      </div>

      <div className="notice-banner">
        <Info size={20} />
        <span>
          <strong>Notice:</strong> Valuations are provisional estimates. Physical inspection is required before final offer approval.
        </span>
      </div>

      {successMsg && (
        <div className="success-badge">
          <CheckCircle size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="error-badge">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {result && (
        <div className={`card-container ${result.success ? "" : "result-rejected"}`} role="status">
          {result.success ? (
            <>
              <h3>Assessment</h3>
              <p>
                Category: <strong>{result.assessment.predicted_category}</strong> · Condition:{" "}
                <strong>{result.assessment.visible_condition}</strong> · Confidence:{" "}
                <strong>{(result.assessment.confidence_score * 100).toFixed(1)}%</strong>
              </p>
              {result.assessment.manual_review_required && (
                <p className="section-note">Flagged for manual review: {result.assessment.review_notes}</p>
              )}
              <p>
                Platform reference valuation:{" "}
                <strong>₹{Number(result.reference_valuation.provisional_amount).toLocaleString("en-IN")}</strong>
                {" · "}
                {result.marketplace_offers.length} organisation offer(s) received
              </p>
            </>
          ) : (
            <>
              <h3>We can't accept this item</h3>
              <ul>
                {(result.rejection_reasons || []).map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </>
          )}
          <button type="button" className="primary-btn" onClick={() => onItemSubmitted && onItemSubmitted()}>
            Go to My Submissions
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-section">
          <h3>1. About the item</h3>
          <div className="form-group">
            <label>E-Waste Category</label>
            <select
              value={formData.item_category}
              onChange={(e) => setFormData({ ...formData, item_category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Item name</label>
            <input
              type="text"
              required
              placeholder="e.g. Dell Inspiron 15"
              value={formData.item_name}
              onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
            />
          </div>

          <div className="form-row">
            <div className="form-group half">
              <label>Brand</label>
              <input
                type="text"
                placeholder="e.g. Dell"
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              />
            </div>
            <div className="form-group half">
              <label>Model</label>
              <input
                type="text"
                placeholder="e.g. 5570"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group half">
              <label>Approx. Weight (kg)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 2.1"
                value={formData.weight}
                onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
              />
            </div>
            <div className="form-group half">
              <label>Quantity</label>
              <input
                type="number"
                min="1"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Description & Visible Damage Notes</label>
            <textarea
              rows="3"
              placeholder="Mention cracks, missing accessories, or screen condition..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
        </div>

        <div className="form-section">
          <h3>2. Photos from each side</h3>
          <p className="section-note">
            Submit front, rear, and close-up views. Avoid dark or blurred photographs.
          </p>

          <div className="angles-grid">
            {ANGLES.map((angle) => {
              const file = images[angle.id];
              return (
                <label
                  key={angle.id}
                  className={`angle-box ${angle.required ? "required" : ""} ${file ? "has-file" : ""}`}
                >
                  {previews[angle.id] && <img className="angle-preview" src={previews[angle.id]} alt="" />}
                  {file && (
                    <button
                      type="button"
                      className="angle-clear"
                      onClick={(e) => clearImage(angle.id, e)}
                      aria-label={`Remove ${angle.id} view photo`}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                  <Camera size={24} aria-hidden="true" />
                  <span className="angle-title">{angle.title}</span>
                  {file
                    ? <span className="file-name">{file.name}</span>
                    : <span className="angle-hint">{angle.required ? "Required · tap to add" : "Tap to add"}</span>}
                  <input
                    type="file"
                    accept="image/*"
                    key={`${angle.id}-${fileInputKey}-${file ? "set" : "empty"}`}
                    aria-label={`${angle.id} view photo`}
                    onChange={(e) => handleImageChange(angle.id, e)}
                  />
                </label>
              );
            })}
          </div>

          <button type="submit" className="primary-btn submit-btn" disabled={loading}>
            {loading
              ? "Uploading and assessing..."
              : pendingItemId
                ? "Retry Photo Upload & Assessment"
                : "Submit for Provisional Assessment"}
          </button>
        </div>
      </form>
    </div>
  );
}
