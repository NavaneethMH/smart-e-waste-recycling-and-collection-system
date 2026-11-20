import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import {
  Package, Clock, CheckCircle, AlertTriangle,
  ArrowRight, ShieldCheck, MapPin, Calendar
} from "lucide-react";

export default function CustomerDashboard({ onNavigateSubmit }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedItemDetail, setSelectedItemDetail] = useState(null);
  const [schedulingItem, setSchedulingItem] = useState(null);
  const [pickupAddress, setPickupAddress] = useState("");

  const loadItems = async () => {
    try {
      setLoading(true);
      const data = await apiRequest("/items/");
      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const openItemDetails = async (itemId) => {
    try {
      const detail = await apiRequest(`/items/${itemId}`);
      setSelectedItemDetail(detail);
    } catch (err) {
      alert("Error loading item details: " + err.message);
    }
  };

  const handleDecision = async (itemId, approved) => {
    try {
      const formData = new FormData();
      formData.append("approved", approved);

      const res = await fetch(`http://127.0.0.1:8000/api/v1/items/${itemId}/customer-decision`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("ewaste_token")}`
        },
        body: formData
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Decision failed");
      }

      alert(approved ? "Offer accepted! Order completed." : "Offer declined.");
      setSelectedItemDetail(null);
      loadItems();
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const handleScheduleCollection = async (e) => {
    e.preventDefault();
    if (!schedulingItem || !pickupAddress) return;

    try {
      const formData = new FormData();
      formData.append("pickup_address", pickupAddress);

      const res = await fetch(`http://127.0.0.1:8000/api/v1/items/${schedulingItem.id}/schedule-collection`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("ewaste_token")}`
        },
        body: formData
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Scheduling failed");
      }

      alert("Doorstep collection scheduled successfully!");
      setSchedulingItem(null);
      setPickupAddress("");
      loadItems();
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <h2>My E-Waste Portal (Customer)</h2>
          <p className="subtitle">Track submitted electronics, provisional AI valuations, and final collection offers.</p>
        </div>
        <button className="primary-btn" onClick={onNavigateSubmit}>
          + Submit New Device
        </button>
      </div>

      {loading && <div className="loading-state">Loading your submissions...</div>}
      {error && <div className="error-badge">{error}</div>}

      {!loading && items.length === 0 && (
        <div className="empty-state">
          <Package size={48} className="empty-icon" />
          <h3>No e-waste items submitted yet</h3>
          <p>Submit discarded electronics to receive provisional pricing and schedule collection.</p>
          <button className="secondary-btn" onClick={onNavigateSubmit}>
            Submit Discarded Device
          </button>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="items-table-card">
          <table className="items-table">
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Category</th>
                <th>Brand / Model</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Submitted Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="item-name-cell">
                    <strong>{item.item_name}</strong>
                  </td>
                  <td>
                    <span className="category-pill">{item.item_category}</span>
                  </td>
                  <td>{item.brand ? `${item.brand} ${item.model || ""}` : "Unspecified"}</td>
                  <td>{item.quantity}</td>
                  <td>
                    <span className={`status-badge status-${item.status}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>{new Date(item.submitted_at).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        className="secondary-btn"
                        style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                        onClick={() => openItemDetails(item.id)}
                      >
                        View Details
                      </button>
                      {item.status === "assessed" && (
                        <button
                          className="primary-btn"
                          style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                          onClick={() => setSchedulingItem(item)}
                        >
                          <Calendar size={13} /> Pickup
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Item Full Detail Modal */}
      {selectedItemDetail && (
        <div className="auth-overlay">
          <div className="auth-card" style={{ maxWidth: "600px", textAlign: "left" }}>
            <h3>E-Waste Lifecycle: {selectedItemDetail.item.item_name}</h3>
            
            <div style={{ marginTop: "1rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div className="stat-card" style={{ padding: "0.75rem" }}>
                <span className="stat-label">Category</span>
                <strong>{selectedItemDetail.item.item_category}</strong>
              </div>
              <div className="stat-card" style={{ padding: "0.75rem" }}>
                <span className="stat-label">Current Status</span>
                <span className={`status-badge status-${selectedItemDetail.item.status}`}>
                  {selectedItemDetail.item.status}
                </span>
              </div>
            </div>

            {/* AI Assessment Result */}
            {selectedItemDetail.assessment && (
              <div style={{ marginTop: "1rem", padding: "1rem", background: "rgba(16, 185, 129, 0.05)", border: "1px solid #10b98133", borderRadius: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#10b981" }}>
                  <ShieldCheck size={18} />
                  <strong>AI Computer Vision Assessment (Provisional)</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.85rem" }}>
                  <span>Visible Condition: <strong>{selectedItemDetail.assessment.visible_condition}</strong></span>
                  <span>Confidence: <strong>{(selectedItemDetail.assessment.confidence_score * 100).toFixed(1)}%</strong></span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>
                  {selectedItemDetail.assessment.review_notes}
                </div>
              </div>
            )}

            {/* Valuation & Offers */}
            {selectedItemDetail.valuation && (
              <div style={{ marginTop: "1rem", padding: "1rem", background: "rgba(59, 130, 246, 0.05)", border: "1px solid #3b82f633", borderRadius: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="stat-label">Provisional Estimate:</span>
                  <strong style={{ fontSize: "1.1rem" }}>₹{Number(selectedItemDetail.valuation.provisional_amount).toFixed(2)}</strong>
                </div>
                {selectedItemDetail.valuation.final_offer_amount && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem", color: "#10b981" }}>
                    <span className="stat-label">Verified Final Offer:</span>
                    <strong style={{ fontSize: "1.3rem" }}>₹{Number(selectedItemDetail.valuation.final_offer_amount).toFixed(2)}</strong>
                  </div>
                )}
              </div>
            )}

            {/* Accept / Decline Offer Controls (if final offer made or assessed) */}
            {selectedItemDetail.item.status === "inspected" && !selectedItemDetail.purchase && (
              <div style={{ marginTop: "1.5rem" }}>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
                  The certified collector has physically verified your device and issued a final offer. Please accept or decline:
                </p>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    className="primary-btn full-width"
                    onClick={() => handleDecision(selectedItemDetail.item.id, true)}
                  >
                    Accept Offer & Finalize
                  </button>
                  <button
                    className="secondary-btn"
                    style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
                    onClick={() => handleDecision(selectedItemDetail.item.id, false)}
                  >
                    Decline
                  </button>
                </div>
              </div>
            )}

            <button
              className="secondary-btn full-width"
              style={{ marginTop: "1.5rem" }}
              onClick={() => setSelectedItemDetail(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Schedule Doorstep Pickup Modal */}
      {schedulingItem && (
        <div className="auth-overlay">
          <div className="auth-card" style={{ maxWidth: "500px" }}>
            <h3>Schedule Pickup: {schedulingItem.item_name}</h3>
            <p className="auth-subtitle">Provide your doorstep pickup address in Bengaluru.</p>
            <form onSubmit={handleScheduleCollection} className="auth-form">
              <div className="form-group">
                <label>Pickup Address</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  required
                  placeholder="Street address, building, floor, landmark, pin code..."
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                <button type="submit" className="primary-btn full-width">
                  Confirm Pickup Request
                </button>
                <button type="button" className="secondary-btn" onClick={() => setSchedulingItem(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
