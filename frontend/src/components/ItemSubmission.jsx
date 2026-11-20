import React, { useState } from "react";
import { apiRequest } from "../services/api";
import { Camera, AlertCircle, CheckCircle, Info } from "lucide-react";

const CATEGORIES = [
  { id: "phones", label: "Phones (Smartphones, Mobiles)" },
  { id: "computers", label: "Computers (Laptops, Desktops, Cabinets)" },
  { id: "tvs", label: "TVs & Displays" },
  { id: "cables", label: "Cables, Chargers & Wires" },
  { id: "appliances", label: "Small Appliances (Microwaves, Kettles)" }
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

  const handleImageChange = (angle, e) => {
    const file = e.target.files[0];
    if (file) {
      setImages((prev) => ({ ...prev, [angle]: file.name }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const payload = {
        item_category: formData.item_category,
        item_name: formData.item_name,
        brand: formData.brand || null,
        model: formData.model || null,
        description: formData.description || null,
        weight: formData.weight ? parseFloat(formData.weight) : null,
        quantity: parseInt(formData.quantity, 10) || 1
      };

      const res = await apiRequest("/items/", "POST", payload);
      setSuccessMsg(`Item "${res.item_name}" submitted successfully! ID: ${res.id}`);
      setFormData({
        item_category: "phones",
        item_name: "",
        brand: "",
        model: "",
        description: "",
        weight: "",
        quantity: 1
      });
      if (onItemSubmitted) onItemSubmitted();
    } catch (err) {
      setErrorMsg(err.message);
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

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-section">
          <h3>1. Item Specification</h3>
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
            <label>Item Name / Title</label>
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
          <h3>2. Multi-Angle Image Capture Guidance</h3>
          <p className="section-note">
            Submit front, rear, and close-up views. Avoid dark or blurred photographs.
          </p>

          <div className="angles-grid">
            <div className="angle-box">
              <Camera size={24} />
              <span className="angle-title">1. Front View (Required)</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageChange("front", e)}
              />
              {images.front && <span className="file-name">{images.front}</span>}
            </div>

            <div className="angle-box">
              <Camera size={24} />
              <span className="angle-title">2. Rear / Back View</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageChange("rear", e)}
              />
              {images.rear && <span className="file-name">{images.rear}</span>}
            </div>

            <div className="angle-box">
              <Camera size={24} />
              <span className="angle-title">3. Side / Edge View</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageChange("side", e)}
              />
              {images.side && <span className="file-name">{images.side}</span>}
            </div>

            <div className="angle-box">
              <Camera size={24} />
              <span className="angle-title">4. Damage Close-up</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageChange("closeup", e)}
              />
              {images.closeup && <span className="file-name">{images.closeup}</span>}
            </div>
          </div>

          <button type="submit" className="primary-btn submit-btn" disabled={loading}>
            {loading ? "Submitting Item..." : "Submit for Provisional Assessment"}
          </button>
        </div>
      </form>
    </div>
  );
}
